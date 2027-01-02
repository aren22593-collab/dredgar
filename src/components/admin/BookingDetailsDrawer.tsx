"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { bookingFullName } from "@/lib/bookings/bookingName";
import NameCheckNotice from "./NameCheckNotice";
import {
  CalendarClock,
  History,
  Check,
  ClipboardList,
  Phone,
  Search,
  RotateCcw,
  Save,
  Trash2,
  UserX,
  X
} from "lucide-react";
import { canMarkNoShow, canTransition, isShownInCalendar } from "@/lib/bookings/bookingStatus";
import type { Booking, Service } from "@/types/domain";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { ChannelPicker } from "@/components/ChannelIcon";
import { adminFetch } from "@/lib/admin/adminFetch";
import type { ClientStats } from "@/lib/clients/clientSegments";
import { useDiscountLabel } from "./ClientDiscount";
import BookingStatusBadge from "./BookingStatusBadge";
import BookingMessageButton from "./BookingMessageButton";
import ServiceCategoryBadge from "./ServiceCategoryBadge";
import { formatDateTitle, formatMoney, parseDateKey } from "./calendarUtils";
import { formatDate, formatDateTime as formatInstant } from "@/lib/i18n/formatDate";
import { minutesFromTime, timeFromMinutes } from "@/lib/availability/time";
import type { Language } from "@/data/translations";
import { pickerServices } from "@/lib/services/serviceSearch";
import { categoriesInUse, categoryName } from "@/lib/services/serviceCategories";
import { useServiceCategories } from "@/lib/admin/useServiceCategories";

/** Words of the procedures editor (search, new totals, the time limit). */
const serviceEditLabels: Record<
  Language,
  { search: string; newTotal: string; until: string; limitHint: string; nothing: string }
> = {
  hy: {
    search: "Որոնել պրոցեդուրա",
    newTotal: "Նոր ընդհանուրը",
    until: "մինչև",
    limitHint: "Եթե նոր տևողությունը չի տեղավորվում (հաջորդ գրանցում, ընդմիջում կամ աշխատանքային օրվա ավարտ), փոփոխությունը չի պահպանվի։",
    nothing: "Ոչինչ չի գտնվել։"
  },
  ru: {
    search: "Поиск процедуры",
    newTotal: "Новый итог",
    until: "до",
    limitHint: "Если новая длительность не помещается (следующая запись, перерыв или конец рабочего дня), изменение не сохранится.",
    nothing: "Ничего не найдено."
  },
  en: {
    search: "Search procedures",
    newTotal: "New total",
    until: "until",
    limitHint: "If the new duration does not fit (the next booking, a break or the end of the working day), the change is not saved.",
    nothing: "Nothing found."
  }
};

const calendarLabels: Record<Language, { remove: string; restore: string; cancelConfirm: string }> = {
  hy: {
    remove: "Ջնջել օրացույցից",
    restore: "Վերադարձնել օրացույց",
    cancelConfirm: "Գրանցումը կչեղարկվի, ժամը կազատվի, հաճախորդը կստանա չեղարկման հաղորդագրություն։ Այն կջնջվի նաև Google օրացույցից։ Շարունակե՞լ։"
  },
  ru: {
    remove: "Удалить из календаря",
    restore: "Вернуть в календарь",
    cancelConfirm: "Запись будет отменена, время освободится, клиент получит сообщение об отмене. Из Google Календаря она тоже удалится. Продолжить?"
  },
  en: {
    remove: "Delete from calendar",
    restore: "Put back in calendar",
    cancelConfirm: "The booking will be cancelled, its time freed and the client told about the cancellation. It is also deleted from Google Calendar. Continue?"
  }
};

const formatValue = (value?: string) => value || "—";

export type BookingDetailsAction =
  | "confirm"
  | "cancel"
  | "suggestReschedule"
  | "changeDateTime"
  | "updateDetails"
  | "complete"
  | "noShow"
  | "hideFromCalendar"
  | "showInCalendar"
  | "setChannel"
  | "nameCheck";

function DetailRow({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="rounded-2xl bg-pearl p-3">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-graphite/45">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-semibold text-graphite">
        {value ?? "—"}
      </p>
    </div>
  );
}

export default function BookingDetailsDrawer({
  booking,
  loadingAction,
  services = [],
  onClose,
  onRunAction,
  onCreateHistory
}: {
  booking: Booking | null;
  loadingAction: string;
  services?: Service[];
  onClose: () => void;
  onRunAction: (
    bookingId: string,
    action: BookingDetailsAction,
    extra?: object
  ) => void | Promise<unknown>;
  onCreateHistory?: (booking: Booking) => void | Promise<unknown>;
}) {
  const { language, t } = useLanguage();
  const [draftServiceIds, setDraftServiceIds] = useState<string[]>([]);
  const [draftComment, setDraftComment] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");
  // "" = no category picked yet: only the booking's procedures are listed.
  const [serviceCategory, setServiceCategory] = useState("");
  const allCategories = useServiceCategories();
  // The client's discount / VIP / blacklist by the clinic's rules.
  const [loadedStats, setLoadedStats] = useState<{ clientId: string; stats: ClientStats } | null>(null);
  const discountLabel = useDiscountLabel();
  const bookingClientId = booking?.clientId;
  // Only the stats of this booking's client (not of the one opened before).
  const clientStats = loadedStats && loadedStats.clientId === bookingClientId ? loadedStats.stats : null;

  useEffect(() => {
    let cancelled = false;
    if (!bookingClientId) {
      return;
    }
    adminFetch(`/api/admin/clients/${bookingClientId}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled && data?.stats) {
          setLoadedStats({ clientId: bookingClientId, stats: data.stats as ClientStats });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [bookingClientId]);

  useEffect(() => {
    if (!booking) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setDraftServiceIds(booking.selectedServiceIds);
      setServiceQuery("");
      setServiceCategory("");
      setDraftComment(booking.comment ?? "");
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [booking]);

  const editableServices = useMemo(() => {
    if (!booking) {
      return [];
    }

    const selectedIds = new Set([...booking.selectedServiceIds, ...draftServiceIds]);
    return services
      .filter((service) => service.active || selectedIds.has(service.id))
      .sort((a, b) => a.name[language].localeCompare(b.name[language]));
  }, [booking, draftServiceIds, language, services]);

  // The chosen procedures always stay in the list; others appear after a
  // category is picked or by search (in every category).
  const shownServices = useMemo(
    () => pickerServices(editableServices, serviceQuery, serviceCategory, draftServiceIds),
    [draftServiceIds, editableServices, serviceCategory, serviceQuery]
  );
  const serviceCategories = useMemo(
    () => categoriesInUse(allCategories, editableServices.map((service) => service.category)),
    [allCategories, editableServices]
  );

  const draftTotals = useMemo(() => {
    const chosen = editableServices.filter((service) => draftServiceIds.includes(service.id));
    const minutes = chosen.reduce((sum, service) => sum + service.durationMinutes, 0);
    const price = chosen.reduce((sum, service) => sum + service.price, 0);
    return { minutes, price };
  }, [draftServiceIds, editableServices]);

  if (!booking) {
    return null;
  }

  const clientName = bookingFullName(booking);
  const actionKey = (action: string) => `${booking.id}:${action}`;
  const isClosed =
    booking.status === "cancelled" ||
    booking.status === "completed" ||
    booking.status === "no_show";
  const servicesCanChange = Boolean(editableServices.length) && !isClosed;
  const canConfirm =
    booking.status === "pending" || booking.status === "reschedule_requested";
  const canCancel = canTransition(booking.status, "cancelled");
  const canReschedule = !isClosed;
  const canComplete =
    booking.status === "confirmed" || booking.status === "no_show";
  const showNoShow =
    booking.status === "confirmed" || booking.status === "completed";
  const noShowAllowed = canMarkNoShow(booking);
  const detailsDirty =
    draftComment !== (booking.comment ?? "") ||
    draftServiceIds.join("|") !== booking.selectedServiceIds.join("|");

  const toggleService = (serviceId: string) => {
    if (!servicesCanChange) {
      return;
    }

    setDraftServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId]
    );
  };

  const saveDetails = () => {
    if (!draftServiceIds.length) {
      return;
    }

    onRunAction(booking.id, "updateDetails", {
      selectedServiceIds: draftServiceIds,
      comment: draftComment
    });
  };
  const removable = isShownInCalendar(booking) && (isClosed || canCancel);
  const removeFromCalendar = () => {
    const labels = calendarLabels[language];
    // A finished booking goes at one click (it can be put back); a future one is cancelled and the client told, so ask.
    if (isClosed || window.confirm(labels.cancelConfirm)) {
      void onRunAction(booking.id, isClosed ? "hideFromCalendar" : "cancel");
    }
  };
  const changeDateTime = () => {
    const nextDate = window.prompt(t.bookings.date, booking.date);
    if (!nextDate) {
      return;
    }

    const nextStartTime = window.prompt(t.bookings.time, booking.startTime);
    if (!nextStartTime) {
      return;
    }

    const nextEndTime = window.prompt(t.bookings.changeDateTime, booking.endTime);
    if (!nextEndTime) {
      return;
    }

    onRunAction(booking.id, "changeDateTime", {
      slot: {
        date: nextDate,
        startTime: nextStartTime,
        endTime: nextEndTime
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label={t.common.close}
        onClick={onClose}
        className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
      />
      <aside className="absolute bottom-0 left-0 right-0 max-h-[92vh] overflow-y-auto rounded-t-[2rem] bg-[#F8F3EF] p-4 shadow-premium sm:p-6 lg:bottom-auto lg:left-auto lg:top-0 lg:h-full lg:max-h-none lg:w-[34rem] lg:rounded-l-[2rem] lg:rounded-tr-none">
        <div className="sticky top-0 z-10 -mx-4 -mt-4 bg-[#F8F3EF]/95 px-4 pb-4 pt-4 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-graphite/50">
                {t.common.details}
              </p>
              <h2 className="mt-1 text-2xl font-semibold">{clientName}</h2>
              <div className="mt-3">
                <BookingStatusBadge status={booking.status} />
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-ink shadow-sm"
                aria-label={t.common.close}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              {booking.clientId ? (
                // The client's services history (client card, History tab), where visits can be edited.
                <Link
                  href={`/admin/clients/${encodeURIComponent(booking.clientId)}?tab=history`}
                  className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/80 bg-white px-3 text-xs font-semibold text-ink shadow-sm hover:bg-pearl"
                  data-testid="booking-client-history"
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.clients.history}
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {booking.nameCheck?.status === "pending" ? (
          <div className="mb-4">
            <NameCheckNotice
              booking={booking}
              language={language}
              onAnswer={(answer) => onRunAction(booking.id, "nameCheck", { answer })}
            />
          </div>
        ) : null}

        <div className="rounded-3xl bg-ink p-4 text-white shadow-soft">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-champagne">
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            {t.bookings.date} / {t.bookings.time}
          </p>
          <p className="mt-2 text-xl font-semibold">
            {formatDateTitle(parseDateKey(booking.date), language)}
          </p>
          <p className="mt-1 text-sm text-white/75">
            {booking.startTime} - {booking.endTime} · {booking.totalDurationMinutes} {t.common.minutes}
          </p>
        </div>

        <section className="mt-4 rounded-3xl border border-champagne/70 bg-white/88 p-4" data-testid="booking-channel">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-graphite/45">
            {t.channels.title}
          </p>
          <p className="mb-3 mt-1 text-xs text-graphite/60">{t.channels.hint}</p>
          <ChannelPicker
            value={booking.preferredChannel ?? "sms"}
            onChange={(channel) => {
              if (channel !== (booking.preferredChannel ?? "sms")) {
                void onRunAction(booking.id, "setChannel", { channel });
              }
            }}
            name="booking-drawer-channel"
          />
        </section>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {removable ? (
            <button
              type="button"
              onClick={removeFromCalendar}
              disabled={loadingAction.startsWith(`${booking.id}:`)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 shadow-sm disabled:opacity-50 sm:col-span-2"
              data-testid="booking-remove-from-calendar"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {calendarLabels[language].remove}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onRunAction(booking.id, "confirm")}
            disabled={!canConfirm || loadingAction === actionKey("confirm")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-sage px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {t.bookings.confirm}
          </button>
          <button
            type="button"
            onClick={() => onRunAction(booking.id, "cancel")}
            disabled={!canCancel || loadingAction === actionKey("cancel")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#B85C55] px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {t.bookings.cancel}
          </button>
          <button
            type="button"
            onClick={() => onRunAction(booking.id, "suggestReschedule")}
            disabled={!canReschedule || loadingAction === actionKey("suggestReschedule")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t.bookings.suggestAnotherTime}
          </button>
          <button
            type="button"
            onClick={changeDateTime}
            disabled={!canReschedule || loadingAction === actionKey("changeDateTime")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm disabled:opacity-50"
            title={t.bookings.changeDateTime}
          >
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            {t.bookings.changeDateTime}
          </button>
          <button
            type="button"
            onClick={() => onRunAction(booking.id, "complete")}
            disabled={!canComplete || loadingAction === actionKey("complete")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 shadow-sm disabled:opacity-50"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {booking.status === "no_show" ? t.bookings.markCameAfterAll : t.bookings.markCompleted}
          </button>
          {showNoShow ? (
            <button
              type="button"
              onClick={() => onRunAction(booking.id, "noShow")}
              disabled={!noShowAllowed || loadingAction === actionKey("noShow")}
              title={noShowAllowed ? undefined : t.bookings.noShowNotStarted}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 shadow-sm disabled:opacity-50"
              data-testid="booking-action-no-show"
            >
              <UserX className="h-4 w-4" aria-hidden="true" />
              {t.bookings.markNoShow}
            </button>
          ) : null}
          {booking.status === "completed" && booking.hiddenFromCalendar ? (
            <button
              type="button"
              onClick={() => onRunAction(booking.id, "showInCalendar")}
              disabled={loadingAction.startsWith(`${booking.id}:`)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm disabled:opacity-50"
              data-testid="booking-restore-to-calendar"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {calendarLabels[language].restore}
            </button>
          ) : null}
          {onCreateHistory ? (
            <button
              type="button"
              onClick={() => onCreateHistory(booking)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm"
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              {t.bookings.createHistory}
            </button>
          ) : null}
          <a
            href={`tel:${booking.phone}`}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-2 text-sm font-semibold text-white shadow-sm sm:col-span-2"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            {t.bookings.callClient}
          </a>
          {/* Asks first: SMS, WhatsApp or Telegram. */}
          <BookingMessageButton booking={booking} className="min-h-12 sm:col-span-2" testId="booking-drawer-message" />
        </div>

        <section className="mt-5 rounded-3xl border border-champagne/70 bg-white/88 p-4 shadow-soft">
          <h3 className="text-lg font-semibold">{t.bookings.services}</h3>
          <div className="mt-3 grid gap-3">
            {booking.servicesSnapshot.map((service) => (
              <article
                key={service.id}
                className="rounded-2xl border border-champagne/60 bg-porcelain p-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold">{service.name[language]}</p>
                    <p className="mt-1 text-sm text-graphite/60">
                      {service.description[language]}
                    </p>
                  </div>
                  <ServiceCategoryBadge category={service.category} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
                  <span className="rounded-full bg-white px-3 py-1">
                    {service.durationMinutes} {t.common.minutes}
                  </span>
                  <span className="rounded-full bg-white px-3 py-1">
                    {formatMoney(service.price, t.common.amd)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {editableServices.length ? (
          <section className="mt-5 rounded-3xl border border-champagne/70 bg-white/88 p-4 shadow-soft">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-graphite/45">
                  {t.bookings.crmDetailsTitle}
                </p>
                <h3 className="text-lg font-semibold">
                  {t.bookings.crmDetailsSubtitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={saveDetails}
                disabled={
                  !detailsDirty ||
                  !draftServiceIds.length ||
                  loadingAction === actionKey("updateDetails")
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white disabled:opacity-45"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {t.common.save}
              </button>
            </div>

            {servicesCanChange ? (
              <select
                className="field-control mt-4 min-h-11"
                aria-label={t.calendar.serviceChooseCategory}
                value={serviceCategory}
                onChange={(event) => setServiceCategory(event.target.value)}
                data-testid="booking-services-category"
              >
                <option value="" disabled>
                  {t.calendar.serviceChooseCategory}
                </option>
                {["all", ...serviceCategories].map((category) => (
                  <option key={category} value={category}>
                    {category === "all" ? t.calendar.serviceAllCategories : categoryName(allCategories, category, language)}
                  </option>
                ))}
              </select>
            ) : null}

            {editableServices.length > 6 ? (
              <label className="relative mt-3 block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sage" aria-hidden="true" />
                <input
                  type="search"
                  value={serviceQuery}
                  onChange={(event) => setServiceQuery(event.target.value)}
                  placeholder={serviceEditLabels[language].search}
                  aria-label={serviceEditLabels[language].search}
                  className="field-control pl-9"
                  data-testid="booking-services-search"
                />
              </label>
            ) : null}

            {servicesCanChange && draftTotals.minutes > 0 ? (
              <p className="mt-3 rounded-2xl bg-pearl px-3 py-2 text-sm" data-testid="booking-services-total">
                <span className="font-semibold">{serviceEditLabels[language].newTotal}:</span>{" "}
                {draftTotals.minutes} {t.common.minutes} · {formatMoney(draftTotals.price, t.common.amd)} ·{" "}
                {booking.startTime}–{timeFromMinutes(minutesFromTime(booking.startTime) + draftTotals.minutes)}
                {detailsDirty ? (
                  <span className="mt-1 block text-xs text-graphite/60">{serviceEditLabels[language].limitHint}</span>
                ) : null}
              </p>
            ) : null}

            <div className="mt-4 grid gap-2">
              {shownServices.length === 0 ? (
                <p className="text-sm text-graphite/60">{serviceEditLabels[language].nothing}</p>
              ) : null}
              {shownServices.map((service) => (
                <label
                  key={service.id}
                  className={`flex items-start gap-3 rounded-2xl border px-3 py-3 text-sm transition ${
                    draftServiceIds.includes(service.id)
                      ? "border-sage/40 bg-sage/10"
                      : "border-champagne/60 bg-porcelain"
                  } ${servicesCanChange ? "cursor-pointer" : "opacity-70"}`}
                >
                  <input
                    type="checkbox"
                    checked={draftServiceIds.includes(service.id)}
                    disabled={!servicesCanChange}
                    onChange={() => toggleService(service.id)}
                    className="mt-1"
                  />
                  <span className="min-w-0">
                    <strong className="block text-ink">{service.name[language]}</strong>
                    <span className="mt-1 block text-xs text-graphite/60">
                      {service.durationMinutes} {t.common.minutes} /{" "}
                      {formatMoney(service.price, t.common.amd)}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            <label className="mt-4 block">
              <span className="field-label">{t.bookings.comment}</span>
              <textarea
                value={draftComment}
                onChange={(event) => setDraftComment(event.target.value)}
                className="field-control min-h-24"
              />
            </label>
          </section>
        ) : null}

        <section className="mt-5 grid gap-3 sm:grid-cols-2">
          <DetailRow label={t.bookings.client} value={clientName} />
          <DetailRow label={t.bookings.phone} value={booking.phone} />
          <DetailRow label={t.bookings.price} value={formatMoney(booking.totalPrice, t.common.amd)} />
          {bookingClientId && clientStats ? (
            <>
              <DetailRow label={t.clients.discount} value={discountLabel(clientStats.discount)} />
              {clientStats.discount ? (
                <DetailRow
                  label={t.calendar.priceWithDiscount}
                  value={formatMoney(
                    Math.round(booking.totalPrice * (1 - clientStats.discount.percent / 100)),
                    t.common.amd
                  )}
                />
              ) : null}
              {clientStats.isVip || clientStats.isBlacklisted ? (
                <DetailRow
                  label={t.clients.status}
                  value={[clientStats.isVip ? t.clients.vip : "", clientStats.isBlacklisted ? t.clients.blacklist : ""]
                    .filter(Boolean)
                    .join(", ")}
                />
              ) : null}
            </>
          ) : null}
          <DetailRow label={t.bookings.date} value={formatDate(booking.date, language)} />
          <DetailRow label={t.bookings.time} value={`${booking.startTime} - ${booking.endTime}`} />
          <DetailRow label={t.bookings.duration} value={`${booking.totalDurationMinutes} ${t.common.minutes}`} />
          <DetailRow label={t.bookings.createdAt} value={formatInstant(booking.createdAt, language)} />
          <DetailRow label={t.bookings.confirmedAt} value={formatValue(booking.confirmedAt)} />
          <DetailRow label={t.bookings.cancelledAt} value={formatValue(booking.cancelledAt)} />
          <DetailRow
            label={t.bookings.attendance}
            value={
              booking.attendance
                ? {
                    awaiting: t.bookings.attendanceAwaiting,
                    confirmed: t.bookings.attendanceConfirmed,
                    declined: t.bookings.attendanceDeclined,
                    no_response: t.bookings.attendanceNoResponse
                  }[booking.attendance.status]
                : t.bookings.attendanceNotAsked
            }
          />
          {booking.cancelledBy === "client" || booking.cancellationReason ? (
            <DetailRow
              label={t.bookings.cancellationReason}
              value={booking.cancellationReason || t.bookings.cancelledByClient}
            />
          ) : null}
          <DetailRow label={t.bookings.googleEvent} value={formatValue(booking.googleCalendarEventId)} />
          <DetailRow label={t.bookings.telegramMessage} value={formatValue(booking.telegramMessageId)} />
          <DetailRow label={t.bookings.bookingId} value={booking.id} />
        </section>

        <section className="mt-5 rounded-3xl border border-champagne/70 bg-white/88 p-4 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-graphite/45">
            {t.bookings.comment}
          </p>
          <p className="mt-2 text-sm leading-6 text-graphite/75">
            {booking.comment || "—"}
          </p>
        </section>
      </aside>
    </div>
  );
}
