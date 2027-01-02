"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Phone,
  RotateCcw,
  Search,
  X,
  UserX
} from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { useBookingsChanged } from "@/lib/admin/bookingUpdates";
import BookingMessageButton from "@/components/admin/BookingMessageButton";
import AdminShell from "@/components/admin/AdminShell";
import BookingStatusBadge from "@/components/admin/BookingStatusBadge";
import PendingRequests from "@/components/admin/PendingRequests";
import { formatCompactDate, getWeekDays, parseDateKey, toDateKey } from "@/components/admin/calendarUtils";
import BookingDetailsDrawer from "@/components/admin/BookingDetailsDrawer";
import ServiceCategoryBadge from "@/components/admin/ServiceCategoryBadge";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { clinicToday } from "@/lib/time/clinicTime";
import type { Language } from "@/data/translations";
import type { Booking, Service } from "@/types/domain";
import { canMarkNoShow, canTransition } from "@/lib/bookings/bookingStatus";
import { formatDate, formatNumber } from "@/lib/i18n/formatDate";

const callLabel: Record<Language, string> = { hy: "Զանգել", ru: "Позвонить", en: "Call" };

/** Titles of the lists on this page. */
type ListLabels = Record<
  "week" | "weekEmpty" | "thisWeek" | "nextWeek" | "backToThisWeek" | "previous" | "next" | "offered" | "found" | "nothing",
  string
>;

const listLabels: Record<Language, ListLabels> = {
  hy: {
    week: "Շաբաթվա հաստատված գրանցումներ",
    weekEmpty: "Այս օրերին հաստատված գրանցումներ չկան։",
    thisWeek: "Այս շաբաթ",
    nextWeek: "Հաջորդ շաբաթ",
    backToThisWeek: "Վերադառնալ այս շաբաթ",
    previous: "Նախորդ շաբաթը",
    next: "Հաջորդ շաբաթը",
    offered: "Սպասում ենք հաճախորդի պատասխանին",
    found: "Որոնման արդյունքներ",
    nothing: "Ոչինչ չի գտնվել։"
  },
  ru: {
    week: "Подтверждённые записи на неделю",
    weekEmpty: "В эти дни подтверждённых записей нет.",
    thisWeek: "Эта неделя",
    nextWeek: "Следующая неделя",
    backToThisWeek: "Вернуться к этой неделе",
    previous: "Предыдущая неделя",
    next: "Следующая неделя",
    offered: "Ждём ответа клиента",
    found: "Результаты поиска",
    nothing: "Ничего не найдено."
  },
  en: {
    week: "Confirmed bookings of the week",
    weekEmpty: "No confirmed bookings on these days.",
    thisWeek: "This week",
    nextWeek: "Next week",
    backToThisWeek: "Back to this week",
    previous: "Previous week",
    next: "Next week",
    offered: "Waiting for the client's answer",
    found: "Search results",
    nothing: "Nothing found."
  }
};

const formatMoney = (value: number, amd: string) =>
  `${formatNumber(value)} ${amd}`;

export default function AdminBookingsPage() {
  const { language, t } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingAction, setLoadingAction] = useState("");
  const [query, setQuery] = useState("");
  // The week of the confirmed list: 0 is this week, 1 the next one. Nothing before
  // it: finished visits are marked completed by themselves and are not in this list.
  const [weekOffset, setWeekOffset] = useState(0);
  // The booking opened in the drawer (to change its procedures and the rest).
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadBookings = () => {
    adminFetch("/api/admin/bookings")
      .then((response) => response.json())
      .then((data) => setBookings(data.bookings ?? []))
      .catch(() => setBookings([]));
  };

  useEffect(loadBookings, []);
  useBookingsChanged(loadBookings);

  useEffect(() => {
    let active = true;
    adminFetch("/api/admin/services")
      .then((response) => response.json())
      .then((data) => {
        if (active) setServices((data.services ?? []) as Service[]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const weekDay = parseDateKey(clinicToday());
  weekDay.setDate(weekDay.getDate() + weekOffset * 7);
  const week = getWeekDays(weekDay);
  const weekFrom = toDateKey(week[0]);
  const weekTo = toDateKey(week[6]);
  const normalizedQuery = query.toLowerCase().trim();

  /** Found in all bookings of all time (cancelled ones left out), the newest visits first. */
  const found = useMemo(() => {
    if (!normalizedQuery) return [];
    // "094 12-34-56" finds +37494123456 too.
    const digits = normalizedQuery.replace(/\D/g, "").replace(/^0/, "");
    return bookings
      .filter((booking) => booking.status !== "cancelled")
      .filter(
        (booking) =>
          `${booking.firstName} ${booking.lastName} ${booking.phone}`.toLowerCase().includes(normalizedQuery) ||
          (digits.length >= 3 && !/\p{L}/u.test(normalizedQuery) && booking.phone.replace(/\D/g, "").includes(digits))
      )
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  }, [bookings, normalizedQuery]);

  const byTime = (a: Booking, b: Booking) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
  // The doctor offered another time: the client has not answered yet, whatever week it is.
  const offered = bookings.filter((booking) => booking.status === "reschedule_requested").sort(byTime);
  // Waiting ones (new requests, offered times) are above; below only the
  // chosen week's confirmed bookings — no cancelled, finished or no-show ones.
  const weekBookings = bookings
    .filter((booking) => booking.date >= weekFrom && booking.date <= weekTo && booking.status === "confirmed")
    .sort(byTime);

  const runAction = async (bookingId: string, action: string, extra = {}) => {
    setLoadingAction(`${bookingId}:${action}`);
    setNotice(null);
    try {
      const response = await adminFetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, action, ...extra })
      });
      const data = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }

      setNotice({
        type: data.warnings?.length ? "error" : "success",
        text: data.warnings?.length
          ? data.warnings.join(", ")
          : t.common.saved
      });
      // The drawer stays open on the updated booking after a procedures/channel change.
      setSelectedBooking((current) =>
        current && (action === "updateDetails" || action === "setChannel" || action === "nameCheck") && data.booking
          ? data.booking
          : null
      );
      loadBookings();
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    } finally {
      setLoadingAction("");
    }
  };

  const changeDateTime = async (booking: Booking) => {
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

    await runAction(booking.id, "changeDateTime", {
      slot: {
        date: nextDate,
        startTime: nextStartTime,
        endTime: nextEndTime
      }
    });
  };

  // Only actions the booking's status allows are shown (the server checks
  // the same rules in bookingStatus.ts).
  const actionButtons = (booking: Booking) => {
    const isOpen = !["cancelled", "completed", "no_show"].includes(booking.status);
    const canConfirm = booking.status === "pending" || booking.status === "reschedule_requested";
    const canComplete = booking.status === "confirmed" || booking.status === "no_show";

    return (
    // Two columns of compact buttons on a computer, so a table row stays short.
    <div className="grid gap-2 sm:grid-cols-2 lg:gap-1.5 lg:[&>*]:min-h-10 lg:[&>*]:px-3 lg:[&>*]:text-xs">
      <button
        type="button"
        onClick={() => setSelectedBooking(booking)}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 py-2 text-xs font-semibold text-ink"
        data-testid={`booking-open-${booking.id}`}
      >
        <ListChecks className="h-4 w-4" aria-hidden="true" />
        {isOpen ? t.bookings.crmDetailsTitle : t.common.details}
      </button>
      {canComplete ? (
        <button
          onClick={() => runAction(booking.id, "complete")}
          disabled={loadingAction === `${booking.id}:complete`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          {booking.status === "no_show" ? t.bookings.markCameAfterAll : t.bookings.markCompleted}
        </button>
      ) : null}
      {canMarkNoShow(booking) ? (
        <button
          onClick={() => runAction(booking.id, "noShow")}
          disabled={loadingAction === `${booking.id}:noShow`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 disabled:opacity-50"
          data-testid="booking-action-no-show"
        >
          <UserX className="h-4 w-4" aria-hidden="true" />
          {t.bookings.markNoShow}
        </button>
      ) : null}
      {canConfirm ? (
      <button
        onClick={() => runAction(booking.id, "confirm")}
        disabled={loadingAction === `${booking.id}:confirm`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-sage px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        {t.bookings.confirm}
      </button>
      ) : null}
      {canTransition(booking.status, "cancelled") ? (
      <button
        onClick={() => runAction(booking.id, "cancel")}
        disabled={loadingAction === `${booking.id}:cancel`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#B85C55] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        <X className="h-4 w-4" aria-hidden="true" />
        {t.bookings.cancel}
      </button>
      ) : null}
      {isOpen ? (
      <>
      <button
        onClick={() => runAction(booking.id, "suggestReschedule")}
        disabled={loadingAction === `${booking.id}:suggestReschedule`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {t.bookings.suggestAnotherTime}
      </button>
      <button
        onClick={() => changeDateTime(booking)}
        disabled={loadingAction === `${booking.id}:changeDateTime`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
      >
        <CalendarClock className="h-4 w-4" aria-hidden="true" />
        {t.bookings.changeDateTime}
      </button>
      </>
      ) : null}
      <a
        href={`tel:${booking.phone}`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-2 text-sm font-semibold text-white"
      >
        <Phone className="h-4 w-4" aria-hidden="true" />
        {t.bookings.callClient}
      </a>
      <BookingMessageButton booking={booking} />
    </div>
    );
  };

  const labels = listLabels[language];

  /** One titled list: a table on a computer, cards on a phone. */
  const bookingList = (id: string, title: string, list: Booking[], empty: string, controls?: ReactNode) => (
    <div className="grid gap-3" data-testid={`bookings-list-${id}`}>
      <h2 className="px-1 text-xl font-semibold">
        {title} <span className="text-base text-graphite/50">({list.length})</span>
      </h2>
      {controls}
      {list.length ? (
        <>
      <section className="hidden overflow-hidden rounded-3xl border border-champagne/60 bg-white/86 shadow-soft lg:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-pearl text-xs uppercase tracking-[0.14em] text-graphite/55">
            <tr>
              <th className="px-4 py-3">{t.bookings.client}</th>
              <th className="px-4 py-3">{t.bookings.services}</th>
              <th className="px-4 py-3">{t.bookings.date}</th>
              <th className="px-4 py-3">{t.bookings.status}</th>
              <th className="px-4 py-3">{t.bookings.price}</th>
              <th className="px-4 py-3">{t.common.details}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((booking) => (
              <tr key={booking.id} className="border-t border-champagne/50 align-top" data-testid={`booking-row-${booking.id}`}>
                <td className="px-4 py-4">
                  <p className="font-semibold">
                    {booking.firstName} {booking.lastName}
                  </p>
                  <a href={`tel:${booking.phone}`} className="mt-1 block text-graphite/65">
                    {booking.phone}
                  </a>
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-2">
                    {booking.servicesSnapshot.map((service) => (
                      <ServiceCategoryBadge key={service.id} category={service.category} />
                    ))}
                  </div>
                  <p className="mt-2 max-w-sm text-graphite/70">
                    {booking.servicesSnapshot.map((service) => service.name[language]).join(", ")}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <p className="font-semibold">{formatDate(booking.date, language)}</p>
                  <p className="text-graphite/65">
                    {booking.startTime}-{booking.endTime}
                  </p>
                  <p className="text-graphite/65">
                    {booking.totalDurationMinutes} {t.common.minutes}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <BookingStatusBadge status={booking.status} />
                </td>
                <td className="px-4 py-4 font-semibold">{formatMoney(booking.totalPrice, t.common.amd)}</td>
                <td className="w-[22rem] px-4 py-4">{actionButtons(booking)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid gap-3 lg:hidden">
        {list.map((booking) => (
          <article
            key={booking.id}
            data-testid={`booking-card-${booking.id}`}
            className="rounded-3xl border border-champagne/60 bg-white/86 p-4 shadow-soft"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">
                  {booking.firstName} {booking.lastName}
                </p>
                <a href={`tel:${booking.phone}`} className="mt-1 block text-sm text-graphite/70">
                  {booking.phone}
                </a>
              </div>
              <BookingStatusBadge status={booking.status} />
            </div>
            <p className="mt-2 text-sm font-semibold">
              {formatDate(booking.date, language)} · {booking.startTime}-{booking.endTime}
            </p>
            <p className="mt-2 text-sm text-graphite/75">
              {booking.servicesSnapshot.map((service) => service.name[language]).join(", ")}
            </p>
            <p className="mt-2 text-sm font-semibold text-graphite/75">
              {booking.totalDurationMinutes} {t.common.minutes} · {formatMoney(booking.totalPrice, t.common.amd)}
            </p>
            {booking.comment ? (
              <p className="mt-3 rounded-2xl bg-pearl p-3 text-sm">
                {booking.comment}
              </p>
            ) : null}
            {/* A short card on a phone: every other action is in the details. */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedBooking(booking)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 py-2 text-sm font-semibold text-ink"
                data-testid={`booking-open-${booking.id}`}
              >
                <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.common.details}
              </button>
              <a
                href={`tel:${booking.phone}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink px-3 py-2 text-sm font-semibold text-white"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                {callLabel[language]}
              </a>
              <BookingMessageButton booking={booking} className="col-span-2" />
            </div>
          </article>
        ))}
      </section>
        </>
      ) : (
        <p className="rounded-3xl border border-dashed border-champagne bg-white/75 p-6 text-center text-sm font-semibold text-graphite/60">
          {empty}
        </p>
      )}
    </div>
  );

  const weekName =
    weekOffset === 0 ? labels.thisWeek : weekOffset === 1 ? labels.nextWeek : "";
  const weekArrow =
    "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-white shadow-sm transition active:scale-95 disabled:bg-champagne/40 disabled:text-graphite/40 disabled:shadow-none";

  /** Leafing the confirmed bookings week by week. */
  const weekControls = (
    <div className="rounded-3xl border border-champagne/60 bg-white/86 p-2 shadow-soft" data-testid="bookings-week-nav">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setWeekOffset((current) => Math.max(0, current - 1))}
          disabled={weekOffset === 0}
          aria-label={labels.previous}
          title={labels.previous}
          className={weekArrow}
          data-testid="bookings-week-previous"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        <div className="min-w-0 text-center" aria-live="polite">
          {weekName ? <p className="text-xs font-semibold text-graphite/60">{weekName}</p> : null}
          <p className="text-base font-semibold text-ink" data-testid="bookings-week-range">
            {formatCompactDate(week[0], language)} – {formatCompactDate(week[6], language)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setWeekOffset((current) => current + 1)}
          aria-label={labels.next}
          title={labels.next}
          className={weekArrow}
          data-testid="bookings-week-next"
        >
          <ChevronRight className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      {weekOffset !== 0 ? (
        <button
          type="button"
          onClick={() => setWeekOffset(0)}
          className="mt-1 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-sky-800"
          data-testid="bookings-week-current"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {labels.backToThisWeek}
        </button>
      ) : null}
    </div>
  );

  return (
    <AdminShell title={t.bookings.title} subtitle={t.bookings.subtitle} ownPending>
      <section className="rounded-3xl border border-champagne/60 bg-white/86 p-4 shadow-soft">
          <label className="relative block">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-graphite/45"
              aria-hidden="true"
            />
            <input
              className="field-control min-h-12 pl-12"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.bookings.searchPlaceholder}
            />
          </label>
      </section>

      {notice ? (
        <p className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
          notice.type === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-800"
        }`}>
          {notice.text}
        </p>
      ) : null}

      {normalizedQuery ? (
        bookingList("found", labels.found, found, labels.nothing)
      ) : (
        <>
          <PendingRequests always onOpen={setSelectedBooking} />
          {offered.length ? bookingList("offered", labels.offered, offered, "") : null}
          {bookingList(
            "week",
            labels.week,
            weekBookings,
            labels.weekEmpty,
            weekControls
          )}
        </>
      )}
      <BookingDetailsDrawer
        booking={selectedBooking}
        loadingAction={loadingAction}
        services={services}
        onClose={() => setSelectedBooking(null)}
        onRunAction={(bookingId, action, extra) => runAction(bookingId, action, extra)}
      />
    </AdminShell>
  );
}
