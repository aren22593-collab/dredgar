"use client";

import type { Booking } from "@/types/domain";
import { bookingCategory } from "@/lib/calendar/eventColors";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { BOOKING_STATUS_STYLES } from "./BookingStatusBadge";
import { getCategoryMeta } from "./ServiceCategoryBadge";

const formatShortName = (booking: Booking) =>
  `${booking.firstName} ${booking.lastName}`.trim();

export default function CalendarDayCell({
  date,
  dateKey,
  bookings,
  freeCount = 0,
  googleCount = 0,
  noteCount = 0,
  override,
  isCurrentMonth,
  isToday,
  isSelected,
  onSelect
}: {
  date: Date;
  dateKey: string;
  bookings: Booking[];
  freeCount?: number;
  /** The doctor's own Google Calendar events that day. */
  googleCount?: number;
  /** The doctor's private notes that day. */
  noteCount?: number;
  /** The day has its own hours (or is a day off). */
  override?: { enabled: boolean };
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  onSelect: (dateKey: string) => void;
}) {
  const { t } = useLanguage();
  const previewBookings = bookings.slice(0, 3);
  const extraCount = Math.max(bookings.length - previewBookings.length, 0);
  const categoryDots = bookings.slice(0, 7).map((booking) => getCategoryMeta(bookingCategory(booking)));

  return (
    <button
      type="button"
      onClick={() => onSelect(dateKey)}
      data-testid={`month-day-${dateKey}`}
      data-selected={isSelected}
      className={`group flex min-h-[4.5rem] w-full min-w-0 flex-col rounded-xl border p-1 text-left transition hover:shadow-soft focus:outline-none focus:ring-4 focus:ring-blush/25 lg:min-h-44 lg:rounded-3xl lg:p-3 lg:hover:-translate-y-0.5 ${
        isSelected
          ? "border-ink bg-white shadow-premium"
          : "border-champagne/60 bg-white/82 shadow-sm"
      } ${isCurrentMonth ? "" : "opacity-45"}`}
    >
      {/* Phone and tablet: the whole month fits the screen; a tap opens the day. */}
      <span className="flex w-full flex-col items-center gap-1 lg:hidden">
        <span
          className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg text-sm font-semibold ${
            isToday ? "bg-ink text-white" : "text-graphite"
          }`}
        >
          {date.getDate()}
        </span>
        {bookings.length ? (
          <>
            <span className="text-[11px] font-bold leading-none text-ink">
              {bookings.length}
              <span className="sr-only"> {t.calendar.bookings}</span>
            </span>
            <span className="flex flex-wrap justify-center gap-0.5" aria-hidden="true">
              {categoryDots.slice(0, 5).map((meta, index) => (
                <span key={index} className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
              ))}
            </span>
          </>
        ) : null}
        {override ? (
          <span className="h-1 w-5 rounded-full bg-amber-500" title={override.enabled ? t.dayPlan.changedBadge : t.dayPlan.offBadge} />
        ) : null}
      </span>

      <div className="hidden items-start justify-between gap-2 lg:flex">
        <div>
          <span
            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-2xl px-2 text-sm font-semibold ${
              isToday ? "bg-ink text-white" : "bg-pearl text-graphite"
            }`}
          >
            {date.getDate()}
          </span>
          <p className="mt-2 text-xs font-semibold text-graphite/55">
            {bookings.length
              ? `${bookings.length} ${t.calendar.bookings}`
              : t.calendar.noBookingsThisDay}
          </p>
          {freeCount > 0 ? (
            <p className="mt-1 text-xs font-semibold text-sage">
              {freeCount} {t.calendar.freeSlots}
            </p>
          ) : null}
          {googleCount > 0 ? (
            <p className="mt-1 text-xs font-semibold text-purple-700" data-testid="month-google-count">
              Google · {googleCount}
            </p>
          ) : null}
          {override ? (
            <p className="mt-1 text-xs font-semibold text-amber-800" data-testid="month-day-override">
              {override.enabled ? t.dayPlan.changedBadge : t.dayPlan.offBadge}
            </p>
          ) : null}
          {noteCount > 0 ? (
            <p className="mt-1 text-xs font-semibold text-amber-700" data-testid="month-note-count">
              {t.dayPlan.noteText} · {noteCount}
            </p>
          ) : null}
        </div>

        {bookings.length ? (
          <div className="flex max-w-[5.5rem] flex-wrap justify-end gap-1">
            {categoryDots.map((meta, index) => (
              <span
                key={`${dateKey}-${index}`}
                className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-3 hidden gap-1.5 lg:grid">
        {previewBookings.map((booking) => {
          const category = getCategoryMeta(bookingCategory(booking));
          const agreed = booking.status === "confirmed" || booking.status === "completed";
          const status = BOOKING_STATUS_STYLES[booking.status];

          return (
            <div
              key={booking.id}
              className={`rounded-2xl border px-2.5 py-2 ${agreed ? category.badgeClass : `bg-porcelain ${status.panelClass}`}`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 shrink-0 rounded-full ${category.dotClass}`} />
                <span className="truncate text-xs font-bold">
                  {booking.startTime} {formatShortName(booking)}
                </span>
              </div>
            </div>
          );
        })}
        {extraCount > 0 ? (
          <span className="rounded-2xl bg-pearl px-3 py-2 text-xs font-semibold text-graphite/70">
            +{extraCount} {t.calendar.more}
          </span>
        ) : null}
      </div>
    </button>
  );
}
