"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Pencil, Plus, Search, Trash2, X } from "lucide-react";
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
 * Admin → Services: the doctor's treatment categories, folded in one line
 * (add, rename, reorder, delete — a deleted one's treatments move to another) and the treatments themselves (name, description,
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
  // The categories sit folded in one line until the doctor opens them.
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState("");
  // Removed category → where its treatments go (sent with the save).
  const [categoryMoves, setCategoryMoves] = useState<Record<string, string>>({});
  // The service window: opened by "Add service" (empty) and by "Edit" (filled in).
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);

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

  // Counted where the treatments will be once the unsaved moves are saved.
  const countByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const service of services) {
      const id = categoryMoves[service.category] ?? service.category;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [services, categoryMoves]);

  // The filter list follows the category editor above at once (added,
  // renamed, removed); a filter on a removed category falls back to "all".
  const activeFilter = categoryFilter === "all" || categories.some((category) => category.id === categoryFilter) ? categoryFilter : "all";
  const servicesPerCategory = useMemo(() => {
    const counts = new Map<string, number>();
    services.forEach((service) => counts.set(service.category, (counts.get(service.category) ?? 0) + 1));
    return counts;
  }, [services]);

  const shownServices = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return services.filter(
      (service) =>
        (activeFilter === "all" || service.category === activeFilter) &&
        (!needle ||
          [service.name.hy, service.name.ru, service.name.en, categoryName(categories, service.category, language)]
            .join(" ")
            .toLocaleLowerCase()
            .includes(needle))
    );
  }, [services, query, activeFilter, categories, language]);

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

  const addCategory = () => {
    const id = newCategoryId();
    editCategories([...categories, { id, name: { hy: "", ru: "", en: "" } }]);
    setCategoriesOpen(true);
    setEditingCategory(id);
    setDeletingCategory(null);
  };

  const askDeleteCategory = (id: string) => {
    setEditingCategory(null);
    if ((countByCategory.get(id) ?? 0) === 0) {
      removeCategory(id, null);
      return;
    }
    setDeletingCategory(id);
    setMoveTarget(categories.find((category) => category.id !== id)?.id ?? "");
  };

  /** Removes a category; its treatments (if any) move to `target` when saved. */
  const removeCategory = (id: string, target: string | null) => {
    if (target) {
      const next: Record<string, string> = {};
      for (const [from, to] of Object.entries(categoryMoves)) next[from] = to === id ? target : to;
      next[id] = target;
      setCategoryMoves(next);
    }
    editCategories(categories.filter((category) => category.id !== id));
    setDeletingCategory(null);
    if (editingCategory === id) setEditingCategory(null);
  };

  const saveCategories = async () => {
    setCategoryNotice(null);
    try {
      const response = await adminFetch("/api/admin/service-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categories, moves: categoryMoves })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      setCategories(data.categories);
      setCategoriesDirty(false);
      setCategoryMoves({});
      setEditingCategory(null);
      if (Array.isArray(data.services)) setServices(data.services);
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
  const openForm = (service: Service) => {
    setDraft(service);
    setServiceNotice(null);
    setFormError(null);
    setFormOpen(true);
  };

  /** A new service starts in the category the list is filtered by. */
  const startAdd = () => {
    const category = savedCategories.some((item) => item.id === activeFilter) ? activeFilter : savedCategories[0]?.id;
    openForm(emptyService(category ?? "consultation"));
  };

  const saveService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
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
      setServices(data.services ?? []);
      setFormOpen(false);
      setServiceNotice({ type: "success", text: t.common.saved });
    } catch (error) {
      // Stays open: nothing typed is lost.
      setFormError({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    } finally {
      setSaving(false);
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
      <button
        type="button"
        onClick={startAdd}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white shadow-soft sm:w-auto sm:self-start"
        data-testid="service-add"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        {t.services.addService}
      </button>

      <section className="rounded-3xl border border-champagne/60 bg-white/86 p-3 shadow-soft sm:p-4" data-testid="service-categories">
        <button
          type="button"
          onClick={() => setCategoriesOpen((open) => !open)}
          aria-expanded={categoriesOpen}
          className="flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-2 py-1 text-left sm:flex-nowrap"
          data-testid="categories-toggle"
        >
          <span className="shrink-0 text-lg font-semibold">{t.services.categoriesTitle}</span>
          <span className="shrink-0 rounded-full bg-pearl px-2.5 py-0.5 text-xs font-semibold text-graphite/70">
            {categories.length}
          </span>
          <span className="order-last min-w-0 basis-full truncate text-sm text-graphite/60 sm:order-none sm:basis-auto sm:flex-1" data-testid="categories-summary">
            {categories.map((category) => categoryName(categories, category.id, language) || t.services.newCategory).join(" · ")}
          </span>
          <ChevronDown
            className={`ml-auto h-5 w-5 shrink-0 transition-transform ${categoriesOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        {categoriesOpen ? (
          <div className="mt-2 min-w-0 px-1" data-testid="categories-panel">
            <p className="px-1 text-sm leading-6 text-graphite/70">{t.services.categoriesHint}</p>
            <ul className="mt-3 grid min-w-0 grid-cols-1 gap-2">
              {categories.map((category, index) => {
                const count = countByCategory.get(category.id) ?? 0;
                const editing = editingCategory === category.id;
                const deleting = deletingCategory === category.id;
                return (
                  <li key={category.id} className="min-w-0 rounded-2xl bg-pearl p-2" data-testid={`category-row-${category.id}`}>
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <p className="min-w-0 flex-1 px-1 leading-tight sm:flex sm:items-baseline sm:gap-2">
                        <span className="block break-words text-sm font-semibold">
                          {categoryName(categories, category.id, language) || t.services.newCategory}
                        </span>
                        <span className="block shrink-0 text-xs font-medium text-graphite/60">
                          {count} {t.services.servicesInCategory}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => moveCategory(index, -1)}
                        disabled={index === 0}
                        aria-label={t.services.moveUp}
                        title={t.services.moveUp}
                        className="grid h-9 w-8 shrink-0 place-items-center rounded-xl sm:w-9 border border-champagne/70 bg-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveCategory(index, 1)}
                        disabled={index === categories.length - 1}
                        aria-label={t.services.moveDown}
                        title={t.services.moveDown}
                        className="grid h-9 w-8 shrink-0 place-items-center rounded-xl sm:w-9 border border-champagne/70 bg-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingCategory(null);
                          setEditingCategory(editing ? null : category.id);
                        }}
                        aria-label={t.common.edit}
                        aria-pressed={editing}
                        title={t.common.edit}
                        className={`grid h-9 w-8 shrink-0 place-items-center rounded-xl sm:w-9 border border-champagne/70 ${
                          editing ? "bg-ink text-white" : "bg-white"
                        }`}
                        data-testid={`category-edit-${category.id}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => askDeleteCategory(category.id)}
                        disabled={categories.length <= 1}
                        aria-label={t.services.deleteCategory}
                        title={t.services.deleteCategory}
                        className="grid h-9 w-8 shrink-0 place-items-center rounded-xl sm:w-9 border border-champagne/70 bg-white text-red-700 disabled:opacity-30"
                        data-testid={`category-delete-${category.id}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {editing ? (
                      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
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
                        <button
                          type="button"
                          onClick={() => setEditingCategory(null)}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
                          data-testid={`category-done-${category.id}`}
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {t.services.doneEditing}
                        </button>
                      </div>
                    ) : null}

                    {deleting ? (
                      <div
                        className="mt-2 rounded-2xl border border-red-200 bg-white p-3"
                        role="alertdialog"
                        data-testid={`category-delete-panel-${category.id}`}
                      >
                        <p className="text-sm leading-6">{t.services.moveBeforeDelete.replace("{count}", String(count))}</p>
                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          <label className="block w-full min-w-0 sm:w-auto sm:flex-1">
                            <span className="mb-1 block text-xs font-semibold text-graphite/70">{t.services.moveTo}</span>
                            <select
                              className="field-control min-h-11"
                              value={moveTarget}
                              onChange={(event) => setMoveTarget(event.target.value)}
                              data-testid={`category-move-target-${category.id}`}
                            >
                              {categories
                                .filter((other) => other.id !== category.id)
                                .map((other) => (
                                  <option key={other.id} value={other.id}>
                                    {categoryName(categories, other.id, language) || t.services.newCategory}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={() => removeCategory(category.id, moveTarget)}
                            disabled={!moveTarget}
                            className="min-h-11 rounded-2xl bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
                            data-testid={`category-delete-confirm-${category.id}`}
                          >
                            {t.services.deleteCategory}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCategory(null)}
                            className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={addCategory}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl border border-dashed border-champagne bg-white px-4 py-2 text-sm font-semibold"
              data-testid="category-add"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t.services.addCategory}
            </button>
          </div>
        ) : null}

        {categoriesOpen || categoriesDirty || categoryNotice ? (
          <div className="mt-3 px-1">
            <div className="flex flex-wrap items-center gap-3">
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
          </div>
        ) : null}
      </section>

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
        {/* One line: opens the list of every category, pick one to see its procedures. */}
        <select
          className="field-control min-h-12"
          aria-label={t.services.allCategories}
          value={activeFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          data-testid="admin-services-category"
        >
          <option value="all">
            {t.services.allCategories} ({services.length})
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryName(categories, category.id, language) || t.services.newCategory} ({servicesPerCategory.get(category.id) ?? 0})
            </option>
          ))}
        </select>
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
                onClick={() => openForm(service)}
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
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/35 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="service-form-title">
          <form
            onSubmit={saveService}
            className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] shadow-premium sm:max-w-4xl sm:rounded-3xl"
            data-testid="service-form"
          >
            <div className="flex items-center justify-between gap-4 border-b border-champagne/60 px-5 py-4">
              <h2 id="service-form-title" className="text-xl font-semibold sm:text-2xl">
                {draft.id ? t.services.editService : t.services.addService}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-champagne/70 bg-white"
                aria-label={t.common.close}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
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
              onFocus={(event) => event.target.select()}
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
              onFocus={(event) => event.target.select()}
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
            </div>
            {/* Always in view, however long the form is. */}
            <div className="grid gap-3 border-t border-champagne/60 bg-white/80 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
              <NoticeLine notice={formError} />
              <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-12 rounded-2xl border border-champagne/70 bg-white px-6 py-3 text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button disabled={saving} className="min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50" data-testid="service-save">
                  {saving ? t.common.loading : t.common.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </AdminShell>
  );
}
