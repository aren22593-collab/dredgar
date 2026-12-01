"use client";

import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, Eye, EyeOff, GripVertical } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import AdminShell from "@/components/admin/AdminShell";
import { translateApiError } from "@/lib/i18n/apiError";
import { adminTranslations } from "@/lib/i18n/adminTranslations";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { type Language } from "@/lib/i18n/translations";
import { useServiceCategories } from "@/lib/admin/useServiceCategories";
import { categoryName } from "@/lib/services/serviceCategories";
import { getLocalizedServiceName } from "@/lib/services/serviceName";
import {
  emptyPortfolioFilters,
  filterPortfolio,
  hasActiveFilters,
  moveItem,
  moveToEdge,
  renumber,
  sortByOrder,
  type PortfolioFilters
} from "@/lib/portfolio/portfolioTools";
import type { Client, LocalizedText, PortfolioItem, Service } from "@/types/domain";

/** "no_client", "client:<id>" or "" (not chosen yet) for the select. */
const subjectValue = (item: Pick<PortfolioItem, "subject" | "clientId">) =>
  item.subject === "no_client" ? "no_client" : item.subject === "client" && item.clientId ? `client:${item.clientId}` : "";

const withSubject = <T extends Pick<PortfolioItem, "subject" | "clientId">>(item: T, value: string): T => {
  if (value === "no_client") {
    return { ...item, subject: "no_client", clientId: undefined };
  }
  if (value.startsWith("client:")) {
    return { ...item, subject: "client", clientId: value.slice("client:".length) };
  }
  return { ...item, subject: undefined, clientId: undefined };
};

const languages: Language[] = ["hy", "ru", "en"];
const todayIso = () => new Date().toLocaleDateString("sv-SE");

const emptyItem: PortfolioItem = {
  id: "",
  imageUrl: "/images/doctor.jpg",
  title: { hy: "", ru: "", en: "" },
  order: 1,
  active: true
};

type BulkDefaults = {
  subject?: PortfolioItem["subject"];
  clientId?: string;
  category: string;
  serviceId: string;
  date: string;
  active: boolean;
};

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);

export default function AdminPortfolioPage() {
  const { language, languageOptions, t } = useLanguage();
  const serviceCategories = useServiceCategories();
  const procedureCategories = serviceCategories.map((category) => category.id);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  // Clients who gave the separate portfolio consent: only they can be chosen.
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [draft, setDraft] = useState<PortfolioItem>(emptyItem);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [filters, setFilters] = useState<PortfolioFilters>(emptyPortfolioFilters);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [quickEdit, setQuickEdit] = useState<PortfolioItem | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [bulk, setBulk] = useState<BulkDefaults>({ category: "", serviceId: "", date: todayIso(), active: true });
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const editorRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const imageUrlInputRef = useRef<HTMLInputElement>(null);

  const loadPortfolio = () => {
    adminFetch("/api/admin/portfolio")
      .then((response) => response.json())
      .then((data) => setPortfolio(data.portfolio ?? []))
      .catch(() => setPortfolio([]));
  };

  useEffect(loadPortfolio, []);
  useEffect(() => {
    adminFetch("/api/admin/clients")
      .then((response) => response.json())
      .then((data) => setClients(data.clients ?? []))
      .catch(() => setClients([]));
    adminFetch("/api/admin/services")
      .then((response) => response.json())
      .then((data) => setServices(data.services ?? []))
      .catch(() => setServices([]));
  }, []);
  const consentingClients = clients.filter((client) => client.portfolioConsent === true && !client.archivedAt);
  const clientById = new Map(clients.map((client) => [client.id, client]));
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const ordered = useMemo(() => sortByOrder(portfolio), [portfolio]);
  const visible = useMemo(() => filterPortfolio(portfolio, filters), [portfolio, filters]);
  const filtered = hasActiveFilters(filters);

  const servicesIn = (category: string) =>
    services.filter((service) => !category || service.category === category);

  const showError = (error: unknown) =>
    setNotice({
      type: "error",
      text: error instanceof Error ? error.message : t.clients.somethingWentWrong
    });

  const savePortfolio = async (items: PortfolioItem[], successText = t.common.saved) => {
    setNotice(null);
    setBusy(true);
    try {
      const response = await adminFetch("/api/admin/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolio: items })
      });
      const data = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }

      const saved: PortfolioItem[] = data.portfolio ?? [];
      setPortfolio(saved);
      setSelected((current) => new Set([...current].filter((id) => saved.some((item) => item.id === id))));
      setNotice({ type: "success", text: successText });
      return true;
    } finally {
      setBusy(false);
    }
  };

  const run = async (items: PortfolioItem[], successText?: string) => {
    try {
      return await savePortfolio(items, successText);
    } catch (error) {
      showError(error);
      return false;
    }
  };

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const isNew = !draft.id;
    const item = {
      ...draft,
      id: draft.id || `portfolio_${globalThis.crypto.randomUUID()}`,
      date: draft.date || todayIso()
    };
    const next = isNew
      ? [...ordered, { ...item, order: ordered.length + 1 }]
      : ordered.map((current) => (current.id === item.id ? item : current));

    if (await run(next)) {
      setDraft(emptyItem);
    }
  };

  const deleteItems = async (itemIds: string[]) => {
    const message =
      itemIds.length === 1
        ? t.portfolio.confirmDelete
        : fill(t.portfolio.confirmBulkDelete, { count: itemIds.length });
    if (!itemIds.length || !window.confirm(message)) {
      return;
    }
    const removed = new Set(itemIds);
    if (await run(renumber(ordered.filter((current) => !removed.has(current.id))))) {
      if (removed.has(draft.id)) {
        setDraft(emptyItem);
      }
      if (quickEdit && removed.has(quickEdit.id)) {
        setQuickEdit(null);
      }
    }
  };

  const patchItems = (itemIds: Iterable<string>, patch: Partial<PortfolioItem>) => {
    const ids = new Set(itemIds);
    return run(ordered.map((item) => (ids.has(item.id) ? { ...item, ...patch } : item)));
  };

  /** Arrows move past the neighbour in the list as it is shown (filters included). */
  const moveBy = (itemId: string, step: -1 | 1) => {
    const index = visible.findIndex((item) => item.id === itemId);
    const target = visible[index + step];
    if (target) {
      void run(moveItem(portfolio, itemId, target.id));
    }
  };

  const onDrop = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    if (dragId && dragId !== targetId && !busy) {
      void run(moveItem(portfolio, dragId, targetId));
    }
    setDragId(null);
  };

  const startEditing = (item: PortfolioItem) => {
    setQuickEdit(null);
    setDraft({ ...item, title: { ...item.title } });
    window.requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      imageUrlInputRef.current?.focus({ preventScroll: true });
    });
  };

  const saveQuickEdit = async () => {
    if (!quickEdit) {
      return;
    }
    if (languages.some((code) => !quickEdit.title[code].trim())) {
      setNotice({ type: "error", text: t.errors.validation_failed });
      return;
    }
    if (await run(ordered.map((item) => (item.id === quickEdit.id ? quickEdit : item)))) {
      setQuickEdit(null);
    }
  };

  const formatUploadError = (message: string) => {
    if (message === "Invalid file type") {
      return t.clients.invalidFileType;
    }

    if (message === "File too large") {
      return t.clients.fileTooLarge;
    }

    return message || t.clients.somethingWentWrong;
  };

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.set("file", file);

    const response = await adminFetch("/api/admin/portfolio/upload", {
      method: "POST",
      body: formData
    });
    const data = await response.json();

    if (!response.ok || data.success !== true || typeof data.imageUrl !== "string") {
      throw new Error(translateApiError(data, t));
    }
    return data.imageUrl as string;
  };

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    setUploadingImage(true);
    setNotice(null);

    try {
      const imageUrl = await uploadFile(file);
      setDraft((current) => ({ ...current, imageUrl }));
      setNotice({ type: "success", text: t.clients.photoUploaded });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t.clients.somethingWentWrong;
      setNotice({ type: "error", text: formatUploadError(message) });
    } finally {
      setUploadingImage(false);
      input.value = "";
    }
  };

  /** Caption for bulk uploads: the procedure name, else the category name, in every language. */
  const bulkCaption = (): LocalizedText => {
    const service = bulk.serviceId ? serviceById.get(bulk.serviceId) : undefined;
    const category = bulk.category || service?.category;
    return Object.fromEntries(
      languages.map((code) => [
        code,
        service
          ? getLocalizedServiceName(service, code)
          : category
            ? categoryName(serviceCategories, category, code)
            : adminTranslations[code].portfolio.title
      ])
    ) as LocalizedText;
  };

  const uploadMany = async (files: File[]) => {
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (!images.length || busy || bulkProgress) {
      return;
    }
    if (!bulk.subject) {
      setNotice({ type: "error", text: t.portfolio.bulkSubjectRequired });
      return;
    }

    setNotice(null);
    // Every other edit waits until the photos are saved: the list saved at the
    // end is the one from now, so a change made meanwhile would be undone.
    setBusy(true);
    setBulkProgress({ done: 0, total: images.length });
    const added: PortfolioItem[] = [];
    const failed: string[] = [];
    const caption = bulkCaption();
    const category = bulk.category || (bulk.serviceId ? serviceById.get(bulk.serviceId)?.category : undefined);

    // One by one: phone photos are large, and the progress stays honest.
    for (const [index, file] of images.entries()) {
      try {
        const imageUrl = await uploadFile(file);
        added.push({
          id: `portfolio_${globalThis.crypto.randomUUID()}`,
          imageUrl,
          title: { ...caption },
          order: ordered.length + added.length + 1,
          active: bulk.active,
          subject: bulk.subject,
          clientId: bulk.subject === "client" ? bulk.clientId : undefined,
          category: category || undefined,
          serviceId: bulk.serviceId || undefined,
          date: bulk.date || todayIso()
        });
      } catch {
        failed.push(file.name);
      }
      setBulkProgress({ done: index + 1, total: images.length });
    }

    setBulkProgress(null);
    setBusy(false);
    if (bulkInputRef.current) {
      bulkInputRef.current.value = "";
    }
    if (added.length) {
      const saved = await run([...ordered, ...added], fill(t.portfolio.bulkDone, { count: added.length }));
      if (!saved) {
        return;
      }
    }
    if (failed.length) {
      setNotice({ type: "error", text: fill(t.portfolio.bulkFailed, { names: failed.join(", ") }) });
    }
  };

  const toggleSelected = (itemId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });

  const categorySelect = (
    value: string,
    onChange: (value: string) => void,
    emptyLabel: string,
    testId?: string,
    withNone = false
  ) => (
    <select
      className="field-control min-h-12"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      data-testid={testId}
    >
      <option value="">{emptyLabel}</option>
      {withNone ? <option value="none">{t.portfolio.noCategory}</option> : null}
      {procedureCategories.map((key) => (
        <option key={key} value={key}>
          {categoryName(serviceCategories, key, language)}
        </option>
      ))}
    </select>
  );

  const serviceSelect = (
    value: string,
    category: string,
    onChange: (value: string) => void,
    emptyLabel: string,
    testId?: string
  ) => (
    <select
      className="field-control min-h-12"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      data-testid={testId}
    >
      <option value="">{emptyLabel}</option>
      {servicesIn(category).map((service) => (
        <option key={service.id} value={service.id}>
          {getLocalizedServiceName(service, language)}
        </option>
      ))}
    </select>
  );

  const subjectOptions = (current?: Pick<PortfolioItem, "subject" | "clientId">) => (
    <>
      <option value="">{t.portfolio.subjectChoose}</option>
      <option value="no_client">{t.portfolio.subjectNoClient}</option>
      {current?.subject === "client" &&
      current.clientId &&
      !consentingClients.some((client) => client.id === current.clientId) ? (
        <option value={`client:${current.clientId}`}>
          {clientById.get(current.clientId)?.fullName ?? current.clientId}
        </option>
      ) : null}
      {consentingClients.map((client) => (
        <option key={client.id} value={`client:${client.id}`}>
          {client.fullName}
        </option>
      ))}
    </>
  );

  const iconButton =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-2xl border border-champagne/70 bg-white text-ink disabled:opacity-40";

  return (
    <AdminShell title={t.portfolio.title} subtitle={t.portfolio.subtitle}>
      <section
        className={`rounded-3xl border-2 border-dashed p-5 shadow-soft transition ${
          dropActive ? "border-ink bg-champagne-glow" : "border-champagne/70 bg-white/86"
        }`}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) {
            return;
          }
          event.preventDefault();
          setDropActive(false);
          void uploadMany([...event.dataTransfer.files]);
        }}
        data-testid="portfolio-bulk"
      >
        <h2 className="text-xl font-semibold">{t.portfolio.bulkTitle}</h2>
        <p className="mt-1 text-sm text-graphite/70">{t.portfolio.bulkHint}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className="field-label">{t.portfolio.subject}</span>
            <select
              className="field-control min-h-12"
              value={subjectValue(bulk)}
              onChange={(event) => setBulk(withSubject(bulk, event.target.value))}
              data-testid="portfolio-bulk-subject"
            >
              {subjectOptions()}
            </select>
          </label>
          <label>
            <span className="field-label">{t.portfolio.category}</span>
            {categorySelect(bulk.category, (category) => setBulk({ ...bulk, category, serviceId: "" }), t.portfolio.notChosen)}
          </label>
          <label>
            <span className="field-label">{t.portfolio.procedure}</span>
            {serviceSelect(bulk.serviceId, bulk.category, (serviceId) => setBulk({ ...bulk, serviceId }), t.portfolio.notChosen)}
          </label>
          <label>
            <span className="field-label">{t.portfolio.photoDate}</span>
            <input
              className="field-control min-h-12"
              type="date"
              value={bulk.date}
              onChange={(event) => setBulk({ ...bulk, date: event.target.value })}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={bulkInputRef}
            className="hidden"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(event) => void uploadMany([...(event.currentTarget.files ?? [])])}
            data-testid="portfolio-bulk-files"
          />
          <button
            type="button"
            onClick={() => (bulk.subject ? bulkInputRef.current?.click() : setNotice({ type: "error", text: t.portfolio.bulkSubjectRequired }))}
            disabled={Boolean(bulkProgress) || busy}
            className="min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {bulkProgress
              ? fill(t.portfolio.bulkUploading, bulkProgress)
              : t.portfolio.bulkChooseFiles}
          </button>
          <span className="text-sm text-graphite/65">{t.portfolio.bulkDrop}</span>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={bulk.active}
              onChange={(event) => setBulk({ ...bulk, active: event.target.checked })}
            />
            {t.portfolio.showOnSiteNow}
          </label>
        </div>
      </section>

      <form
        ref={editorRef}
        onSubmit={saveItem}
        className="rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft"
      >
        <h2 className="text-xl font-semibold">
          {draft.id ? t.portfolio.editPhoto : t.portfolio.addPhoto}
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="md:col-span-2">
            <span className="field-label">{t.portfolio.imageUrl}</span>
            <input
              ref={imageUrlInputRef}
              className="field-control min-h-12"
              value={draft.imageUrl}
              onChange={(event) =>
                setDraft({ ...draft, imageUrl: event.target.value })
              }
              required
            />
            <input
              ref={fileInputRef}
              className="hidden"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={uploadImage}
              data-testid="portfolio-single-file"
            />
            {draft.imageUrl ? (
              <div className="relative mt-3 aspect-[4/5] w-32 overflow-hidden rounded-2xl bg-champagne-glow">
                <Image
                  key={draft.imageUrl}
                  src={draft.imageUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="128px"
                  className="object-cover"
                  data-testid="portfolio-draft-preview"
                />
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImage}
              className="mt-3 min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {uploadingImage ? t.common.loading : t.clients.uploadPhoto}
            </button>
          </label>
          <label>
            <span className="field-label">{t.portfolio.photoDate}</span>
            <input
              className="field-control min-h-12"
              type="date"
              value={draft.date ?? ""}
              onChange={(event) => setDraft({ ...draft, date: event.target.value || undefined })}
            />
          </label>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label>
            <span className="field-label">{t.portfolio.subject}</span>
            <select
              className="field-control min-h-12"
              value={subjectValue(draft)}
              onChange={(event) => setDraft(withSubject(draft, event.target.value))}
              data-testid="portfolio-subject"
              required
            >
              {subjectOptions(draft)}
            </select>
          </label>
          <label>
            <span className="field-label">{t.portfolio.category}</span>
            {categorySelect(
              draft.category ?? "",
              (category) =>
                setDraft({
                  ...draft,
                  category: category || undefined,
                  serviceId:
                    draft.serviceId && serviceById.get(draft.serviceId)?.category === category ? draft.serviceId : undefined
                }),
              t.portfolio.notChosen
            )}
          </label>
          <label>
            <span className="field-label">{t.portfolio.procedure}</span>
            {serviceSelect(
              draft.serviceId ?? "",
              draft.category ?? "",
              (serviceId) =>
                setDraft({
                  ...draft,
                  serviceId: serviceId || undefined,
                  category: serviceId ? serviceById.get(serviceId)?.category ?? draft.category : draft.category
                }),
              t.portfolio.notChosen
            )}
          </label>
        </div>
        <span className="mt-1 block text-xs text-graphite/65">{t.portfolio.subjectHint}</span>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {languageOptions.map((option) => (
            <label key={option.code}>
              <span className="field-label">
                {t.portfolio.caption} ({option.shortLabel})
              </span>
              <input
                className="field-control min-h-12"
                value={draft.title[option.code]}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    title: { ...draft.title, [option.code]: event.target.value }
                  })
                }
                required
              />
            </label>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-3 rounded-2xl bg-pearl p-4">
          <input
            type="checkbox"
            checked={draft.active}
            onChange={(event) =>
              setDraft({ ...draft, active: event.target.checked })
            }
          />
          <span className="text-sm font-semibold">{t.portfolio.active}</span>
        </label>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={uploadingImage || busy}
            className="min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {t.portfolio.savePhoto}
          </button>
          {draft.id ? (
            <button
              type="button"
              onClick={() => setDraft(emptyItem)}
              className="min-h-12 rounded-2xl border border-champagne/70 bg-white px-6 py-3 text-sm font-semibold"
            >
              {t.portfolio.cancelEdit}
            </button>
          ) : null}
        </div>
      </form>

      {notice ? (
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
      ) : null}

      <section className="rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft" data-testid="portfolio-filters">
        <h2 className="text-lg font-semibold">{t.portfolio.filtersTitle}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <label>
            <span className="field-label">{t.common.search}</span>
            <input
              className="field-control min-h-12"
              type="search"
              placeholder={t.portfolio.searchCaption}
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            />
          </label>
          <label>
            <span className="field-label">{t.portfolio.category}</span>
            {categorySelect(
              filters.category,
              (category) => setFilters({ ...filters, category, serviceId: "" }),
              t.portfolio.allCategories,
              "portfolio-filter-category",
              true
            )}
          </label>
          <label>
            <span className="field-label">{t.portfolio.procedure}</span>
            {serviceSelect(
              filters.serviceId,
              filters.category === "none" ? "" : filters.category,
              (serviceId) => setFilters({ ...filters, serviceId }),
              t.portfolio.allProcedures
            )}
          </label>
          <label>
            <span className="field-label">{t.portfolio.visibility}</span>
            <select
              className="field-control min-h-12"
              value={filters.visibility}
              onChange={(event) =>
                setFilters({ ...filters, visibility: event.target.value as PortfolioFilters["visibility"] })
              }
              data-testid="portfolio-filter-visibility"
            >
              <option value="all">{t.common.all}</option>
              <option value="active">{t.portfolio.visibilityActive}</option>
              <option value="hidden">{t.portfolio.visibilityHidden}</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <label>
              <span className="field-label">{t.portfolio.dateFrom}</span>
              <input
                className="field-control min-h-12 px-2"
                type="date"
                value={filters.dateFrom}
                onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })}
              />
            </label>
            <label>
              <span className="field-label">{t.portfolio.dateTo}</span>
              <input
                className="field-control min-h-12 px-2"
                type="date"
                value={filters.dateTo}
                onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })}
              />
            </label>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex min-h-11 items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={filters.needsAttention}
              onChange={(event) => setFilters({ ...filters, needsAttention: event.target.checked })}
            />
            {t.portfolio.needsAttention}
          </label>
          {filtered ? (
            <button
              type="button"
              onClick={() => setFilters(emptyPortfolioFilters)}
              className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 font-semibold"
            >
              {t.portfolio.resetFilters}
            </button>
          ) : null}
          <span className="text-graphite/65" data-testid="portfolio-count">
            {fill(t.portfolio.showingCount, { shown: visible.length, total: portfolio.length })}
          </span>
        </div>
        <p className="mt-2 text-xs text-graphite/60">{t.portfolio.dragHint}</p>
      </section>

      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-3xl border border-champagne/60 bg-white/95 p-3 shadow-soft">
        <button
          type="button"
          onClick={() => setSelected(new Set(visible.map((item) => item.id)))}
          disabled={!visible.length}
          className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          {t.portfolio.selectAllShown}
        </button>
        {selected.size ? (
          <>
            <span className="px-2 text-sm font-semibold" data-testid="portfolio-selected-count">
              {fill(t.portfolio.selectedCount, { count: selected.size })}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void patchItems(selected, { active: true })}
              className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
            >
              {t.portfolio.bulkShow}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void patchItems(selected, { active: false })}
              className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
            >
              {t.portfolio.bulkHide}
            </button>
            <select
              className="field-control min-h-11 w-auto"
              value=""
              disabled={busy}
              aria-label={t.portfolio.bulkSetCategory}
              onChange={(event) => {
                const value = event.target.value;
                if (value) {
                  const ids = new Set(selected);
                  void run(
                    ordered.map((item) =>
                      ids.has(item.id)
                        ? {
                            ...item,
                            category: value === "none" ? undefined : value,
                            serviceId:
                              item.serviceId && serviceById.get(item.serviceId)?.category === value
                                ? item.serviceId
                                : undefined
                          }
                        : item
                    )
                  );
                }
              }}
              data-testid="portfolio-bulk-category"
            >
              <option value="">{t.portfolio.bulkSetCategory}</option>
              <option value="none">{t.portfolio.noCategory}</option>
              {procedureCategories.map((key) => (
                <option key={key} value={key}>
                  {categoryName(serviceCategories, key, language)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void deleteItems([...selected])}
              className="min-h-11 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"
            >
              {t.portfolio.bulkDelete}
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="min-h-11 rounded-2xl px-4 py-2 text-sm font-semibold text-graphite/70"
            >
              {t.portfolio.clearSelection}
            </button>
          </>
        ) : null}
      </div>

      {!visible.length && portfolio.length ? (
        <p className="rounded-2xl bg-pearl px-4 py-6 text-center text-sm text-graphite/70">{t.portfolio.emptyFiltered}</p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, index) => {
          const editing = quickEdit?.id === item.id ? quickEdit : null;
          const service = item.serviceId ? serviceById.get(item.serviceId) : undefined;
          return (
            <article
              key={item.id}
              draggable={!editing && !busy}
              onDragStart={(event) => {
                setDragId(item.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragId(null)}
              onDragOver={(event) => {
                if (dragId) {
                  event.preventDefault();
                }
              }}
              onDrop={(event) => onDrop(event, item.id)}
              className={`overflow-hidden rounded-3xl border bg-white/86 shadow-soft transition ${
                selected.has(item.id) ? "border-ink ring-2 ring-ink/30" : "border-champagne/60"
              } ${dragId === item.id ? "opacity-50" : ""}`}
              data-testid="portfolio-card"
            >
              <div className="relative aspect-[4/5] bg-champagne-glow">
                <Image
                  src={item.imageUrl}
                  alt={item.title[language]}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className={`object-cover ${item.active ? "" : "opacity-50 grayscale"}`}
                />
                <label className="absolute left-3 top-3 flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-2xl bg-white/90 shadow-soft">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={selected.has(item.id)}
                    onChange={() => toggleSelected(item.id)}
                    aria-label={t.portfolio.selectPhoto}
                  />
                </label>
                <span
                  className="absolute right-3 top-3 hidden min-h-11 min-w-11 cursor-grab items-center justify-center rounded-2xl bg-white/90 text-ink shadow-soft sm:flex"
                  aria-hidden="true"
                >
                  <GripVertical size={18} />
                </span>
              </div>
              <div className="p-5">
                {editing ? (
                  <div className="grid gap-3" data-testid="portfolio-quick-edit">
                    {languageOptions.map((option) => (
                      <label key={option.code}>
                        <span className="field-label">
                          {t.portfolio.caption} ({option.shortLabel})
                        </span>
                        <input
                          className="field-control min-h-11"
                          value={editing.title[option.code]}
                          onChange={(event) =>
                            setQuickEdit({
                              ...editing,
                              title: { ...editing.title, [option.code]: event.target.value }
                            })
                          }
                        />
                      </label>
                    ))}
                    <label>
                      <span className="field-label">{t.portfolio.category}</span>
                      {categorySelect(
                        editing.category ?? "",
                        (category) =>
                          setQuickEdit({
                            ...editing,
                            category: category || undefined,
                            serviceId:
                              editing.serviceId && serviceById.get(editing.serviceId)?.category === category
                                ? editing.serviceId
                                : undefined
                          }),
                        t.portfolio.notChosen
                      )}
                    </label>
                    <label>
                      <span className="field-label">{t.portfolio.procedure}</span>
                      {serviceSelect(
                        editing.serviceId ?? "",
                        editing.category ?? "",
                        (serviceId) =>
                          setQuickEdit({
                            ...editing,
                            serviceId: serviceId || undefined,
                            category: serviceId ? serviceById.get(serviceId)?.category ?? editing.category : editing.category
                          }),
                        t.portfolio.notChosen
                      )}
                    </label>
                    <label>
                      <span className="field-label">{t.portfolio.photoDate}</span>
                      <input
                        className="field-control min-h-11"
                        type="date"
                        value={editing.date ?? ""}
                        onChange={(event) => setQuickEdit({ ...editing, date: event.target.value || undefined })}
                      />
                    </label>
                    <label>
                      <span className="field-label">{t.portfolio.subject}</span>
                      <select
                        className="field-control min-h-11"
                        value={subjectValue(editing)}
                        onChange={(event) => setQuickEdit(withSubject(editing, event.target.value))}
                      >
                        {subjectOptions(editing)}
                      </select>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveQuickEdit()}
                        className="min-h-11 rounded-2xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {t.common.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickEdit(null)}
                        className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-lg font-semibold">{item.title[language]}</p>
                    <p className="mt-1 text-sm text-graphite/65">
                      #{item.order} · {item.active ? t.common.active : t.common.inactive}
                      {item.date ? ` · ${item.date}` : ""}
                    </p>
                    {item.category || service ? (
                      <p className="mt-1 text-sm text-graphite/75">
                        {[
                          item.category ? categoryName(serviceCategories, item.category, language) : "",
                          service ? getLocalizedServiceName(service, language) : ""
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {!item.subject ? (
                      <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                        {t.portfolio.subjectMissing}
                      </p>
                    ) : item.subject === "client" && item.clientId && clientById.get(item.clientId)?.portfolioConsent !== true ? (
                      <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                        {t.portfolio.subjectHidden}
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        title={t.portfolio.moveFirst}
                        aria-label={t.portfolio.moveFirst}
                        disabled={busy || item.id === ordered[0]?.id}
                        onClick={() => void run(moveToEdge(portfolio, item.id, "start"))}
                        className={iconButton}
                      >
                        <ChevronsUp size={18} />
                      </button>
                      <button
                        type="button"
                        title={t.portfolio.moveUp}
                        aria-label={t.portfolio.moveUp}
                        disabled={busy || index === 0}
                        onClick={() => moveBy(item.id, -1)}
                        className={iconButton}
                      >
                        <ArrowUp size={18} />
                      </button>
                      <button
                        type="button"
                        title={t.portfolio.moveDown}
                        aria-label={t.portfolio.moveDown}
                        disabled={busy || index === visible.length - 1}
                        onClick={() => moveBy(item.id, 1)}
                        className={iconButton}
                      >
                        <ArrowDown size={18} />
                      </button>
                      <button
                        type="button"
                        title={t.portfolio.moveLast}
                        aria-label={t.portfolio.moveLast}
                        disabled={busy || item.id === ordered[ordered.length - 1]?.id}
                        onClick={() => void run(moveToEdge(portfolio, item.id, "end"))}
                        className={iconButton}
                      >
                        <ChevronsDown size={18} />
                      </button>
                      <button
                        type="button"
                        title={item.active ? t.portfolio.hideOnSite : t.portfolio.showOnSite}
                        aria-label={item.active ? t.portfolio.hideOnSite : t.portfolio.showOnSite}
                        disabled={busy}
                        onClick={() => void patchItems([item.id], { active: !item.active })}
                        className={iconButton}
                      >
                        {item.active ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setQuickEdit({ ...item, title: { ...item.title } })}
                        className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
                      >
                        {t.portfolio.quickEdit}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="min-h-11 rounded-2xl bg-ink px-4 py-2 text-sm font-semibold text-white"
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteItems([item.id])}
                        className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold"
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </AdminShell>
  );
}
