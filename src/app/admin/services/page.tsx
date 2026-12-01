"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { setServiceCategories, useServiceCategories } from "@/lib/admin/useServiceCategories";
import AdminShell from "@/components/admin/AdminShell";
import ServiceCategoryBadge from "@/components/admin/ServiceCategoryBadge";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { categoryName, newCategoryId } from "@/lib/services/serviceCategories";
import type { Service, ServiceCategory } from "@/types/domain";
import { formatNumber } from "@/lib/i18n/formatDate";

const emptyService = (category: string): Service => ({
  id: "",
  category,
  name: { hy: "", ru: "", en: "" },
  description: { hy: "", ru: "", en: "" },
  durationMinutes: 30,
  price: 0,
  active: true
});

type Notice = { type: "success" | "error"; text: string } | null;

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p
      role={notice.type === "error" ? "alert" : "status"}
      className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
        notice.type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {notice.text}
    </p>
  );
}

/**
 * Admin → Services: the doctor's treatment categories (add, rename, reorder,
 * remove an empty one) and the treatments themselves (name, description,
 * category, duration, price, on/off).
 */
export default function AdminServicesPage() {
  const { language, languageOptions, t } = useLanguage();
  const savedCategories = useServiceCategories();
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>(savedCategories);
  const [categoriesDirty, setCategoriesDirty] = useState(false);
  const [draft, setDraft] = useState<Service>(() => emptyService(savedCategories[0]?.id ?? "consultation"));
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [serviceNotice, setServiceNotice] = useState<Notice>(null);
  const [categoryNotice, setCategoryNotice] = useState<Notice>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // The saved list arrives after the first render: show it until the doctor starts editing.
  const [shownSaved, setShownSaved] = useState(savedCategories);
  if (savedCategories !== shownSaved) {
    setShownSaved(savedCategories);
    if (!categoriesDirty) setCategories(savedCategories);
  }

  useEffect(() => {
    adminFetch("/api/admin/services")
      .then((response) => response.json())
      .then((data) => setServices(data.services ?? []))
      .catch(() => setServices([]));
  }, []);

  const countByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const service of services) counts.set(service.category, (counts.get(service.category) ?? 0) + 1);
    return counts;
  }, [services]);

  const shownServices = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return services.filter(
      (service) =>
        (categoryFilter === "all" || service.category === categoryFilter) &&
        (!needle ||
          [service.name.hy, service.name.ru, service.name.en, categoryName(categories, service.category, language)]
            .join(" ")
            .toLocaleLowerCase()
            .includes(needle))
    );
  }, [services, query, categoryFilter, categories, language]);

  // ---- Categories ----
  const editCategories = (next: ServiceCategory[]) => {
    setCategories(next);
    setCategoriesDirty(true);
    setCategoryNotice(null);
  };

  const renameCategory = (id: string, code: keyof ServiceCategory["name"], value: string) =>
    editCategories(
      categories.map((category) =>
        category.id === id ? { ...category, name: { ...category.name, [code]: value } } : category
      )
    );

  const moveCategory = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    [next[index], next[target]] = [next[target], next[index]];
    editCategories(next);
  };

  const addCategory = () =>
    editCategories([...categories, { id: newCategoryId(), name: { hy: "", ru: "", en: "" } }]);

  const removeCategory = (id: string) => editCategories(categories.filter((category) => category.id !== id));

  const saveCategories = async () => {
    setCategoryNotice(null);
    try {
      const response = await adminFetch("/api/admin/service-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categories })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      setCategories(data.categories);
      setCategoriesDirty(false);
      setServiceCategories(data.categories);
      setCategoryNotice({ type: "success", text: t.common.saved });
    } catch (error) {
      setCategoryNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    }
  };

  // ---- Services ----
  const startEdit = (service: Service) => {
    setDraft(service);
    setServiceNotice(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cancelEdit = () => {
    setDraft(emptyService(categories[0]?.id ?? "consultation"));
    setServiceNotice(null);
  };

  const saveService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServiceNotice(null);
    try {
      const response = await adminFetch("/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft)
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      setDraft(emptyService(draft.category));
      setServices(data.services ?? []);
      setServiceNotice({ type: "success", text: t.common.saved });
    } catch (error) {
      setServiceNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    }
  };

  const deleteService = async (serviceId: string) => {
    setServiceNotice(null);
    try {
      const response = await adminFetch(`/api/admin/services?id=${encodeURIComponent(serviceId)}`, {
        method: "DELETE"
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      setServices(data.services ?? []);
      setServiceNotice({ type: "success", text: t.common.saved });
    } catch (error) {
      setServiceNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    }
  };

  // The service form offers the saved categories (a new one must be saved first).
  const selectableCategories = savedCategories.some((category) => category.id === draft.category)
    ? savedCategories
    : [...savedCategories, { id: draft.category, name: { hy: draft.category, ru: draft.category, en: draft.category } }];

  return (
    <AdminShell title={t.services.title} subtitle={t.services.subtitle}>
      <section className="rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft" data-testid="service-categories">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold">{t.services.categoriesTitle}</h2>
            <p className="mt-1 text-sm leading-6 text-graphite/70">{t.services.categoriesHint}</p>
          </div>
          <button
            type="button"
            onClick={addCategory}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
            data-testid="category-add"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.services.addCategory}
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          {categories.map((category, index) => {
            const count = countByCategory.get(category.id) ?? 0;
            return (
              <div key={category.id} className="rounded-2xl bg-pearl p-3" data-testid={`category-row-${category.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-words text-sm font-semibold">
                    {categoryName(categories, category.id, language) || t.services.newCategory}
                    <span className="ml-2 text-xs font-medium text-graphite/60">
                      {count} {t.services.servicesInCategory}
                    </span>
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveCategory(index, -1)}
                      disabled={index === 0}
                      aria-label={t.services.moveUp}
                      title={t.services.moveUp}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/70 bg-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCategory(index, 1)}
                      disabled={index === categories.length - 1}
                      aria-label={t.services.moveDown}
                      title={t.services.moveDown}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/70 bg-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCategory(category.id)}
                      disabled={count > 0}
                      aria-label={t.common.delete}
                      title={count > 0 ? t.errors.category_in_use : t.common.delete}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/70 bg-white text-red-700 disabled:opacity-30"
                      data-testid={`category-delete-${category.id}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {languageOptions.map((option) => (
                    <label key={option.code} className="block min-w-0">
                      <span className="sr-only">
                        {t.services.name} ({option.shortLabel})
                      </span>
                      <input
                        className="field-control min-h-11"
                        value={category.name[option.code]}
                        onChange={(event) => renameCategory(category.id, option.code, event.target.value)}
                        placeholder={`${t.services.name} (${option.shortLabel})`}
                        maxLength={60}
                        data-testid={`category-name-${category.id}-${option.code}`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void saveCategories()}
            disabled={!categoriesDirty}
            className="min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-40"
            data-testid="categories-save"
          >
            {t.services.saveCategories}
          </button>
          <p className="text-xs text-graphite/60">{t.services.nameHint}</p>
        </div>
        <div className="mt-3">
          <NoticeLine notice={categoryNotice} />
        </div>
      </section>

      <form
        ref={formRef}
        onSubmit={saveService}
        className="scroll-mt-24 rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft"
        data-testid="service-form"
      >
        <h2 className="text-xl font-semibold">{draft.id ? t.services.editService : t.services.addService}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label>
            <span className="field-label">{t.services.category}</span>
            <select
              className="field-control min-h-12"
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              required
              data-testid="service-category"
            >
              {selectableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryName(selectableCategories, category.id, language)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">{t.services.durationMinutes}</span>
            <input
              className="field-control min-h-12"
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              step={5}
              value={draft.durationMinutes}
              onChange={(event) => setDraft({ ...draft, durationMinutes: Number(event.target.value) })}
              required
              data-testid="service-duration"
            />
          </label>
          <label>
            <span className="field-label">{t.services.priceAmd}</span>
            <input
              className="field-control min-h-12"
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.price}
              onChange={(event) => setDraft({ ...draft, price: Number(event.target.value) })}
              required
              data-testid="service-price"
            />
          </label>
          <label className="flex items-center gap-3 rounded-2xl bg-pearl p-4">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
            />
            <span className="text-sm font-semibold">{t.services.active}</span>
          </label>
        </div>

        <p className="mt-4 text-xs text-graphite/60">{t.services.nameHint}</p>
        <div className="mt-2 grid gap-4 lg:grid-cols-3">
          {languageOptions.map((option) => (
            <div key={option.code} className="rounded-2xl bg-pearl p-4">
              <label>
                <span className="field-label">
                  {t.services.name} ({option.shortLabel})
                </span>
                <input
                  className="field-control min-h-12"
                  value={draft.name[option.code]}
                  onChange={(event) =>
                    setDraft({ ...draft, name: { ...draft.name, [option.code]: event.target.value } })
                  }
                  required={option.code === "hy" && !draft.name.ru && !draft.name.en}
                  data-testid={`service-name-${option.code}`}
                />
              </label>
              <label className="mt-3 block">
                <span className="field-label">
                  {t.services.description} ({option.shortLabel})
                </span>
                <textarea
                  className="field-control min-h-24"
                  value={draft.description[option.code]}
                  onChange={(event) =>
                    setDraft({ ...draft, description: { ...draft.description, [option.code]: event.target.value } })
                  }
                />
              </label>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button className="min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white" data-testid="service-save">
            {t.services.save}
          </button>
          {draft.id ? (
            <button
              type="button"
              onClick={cancelEdit}
              className="min-h-12 rounded-2xl border border-champagne/70 bg-white px-6 py-3 text-sm font-semibold"
            >
              {t.services.cancelEdit}
            </button>
          ) : null}
        </div>
      </form>

      <NoticeLine notice={serviceNotice} />

      <section className="grid gap-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-graphite/45" aria-hidden="true" />
          <input
            type="search"
            className="field-control min-h-12 pl-12"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.services.search}
            data-testid="admin-services-search"
          />
        </label>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {["all", ...savedCategories.map((category) => category.id)].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategoryFilter(id)}
              aria-pressed={categoryFilter === id}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${
                categoryFilter === id ? "border-ink bg-ink text-white" : "border-champagne/70 bg-white text-graphite"
              }`}
            >
              {id === "all" ? t.services.allCategories : categoryName(savedCategories, id, language)}
              {id !== "all" ? <span className="ml-1.5 opacity-60">{countByCategory.get(id) ?? 0}</span> : null}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {shownServices.map((service) => (
          <article
            key={service.id}
            className="rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft"
            data-testid={`admin-service-${service.id}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-xl font-semibold">{service.name[language]}</p>
                <div className="mt-2">
                  <ServiceCategoryBadge category={service.category} />
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-pearl px-3 py-1 text-xs font-semibold">
                {service.active ? t.common.active : t.common.inactive}
              </span>
            </div>
            {service.description[language] ? (
              <p className="mt-3 text-sm leading-6 text-graphite/75">{service.description[language]}</p>
            ) : null}
            <p className="mt-3 text-sm font-semibold">
              {service.durationMinutes} {t.common.minutes} · {formatNumber(service.price)} {t.common.amd}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startEdit(service)}
                className="min-h-11 rounded-2xl bg-ink px-4 py-2 text-sm font-semibold text-white"
                data-testid={`admin-service-edit-${service.id}`}
              >
                {t.common.edit}
              </button>
              <button
                type="button"
                onClick={() => void deleteService(service.id)}
                className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
              >
                {t.common.delete}
              </button>
            </div>
          </article>
        ))}
      </section>
    </AdminShell>
  );
}
