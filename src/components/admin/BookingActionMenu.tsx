"use client";

import { type FormEvent, useState } from "react";
import { ArrowLeft, CalendarClock, Repeat, Trash2, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { Booking } from "@/types/domain";
import { canTransition } from "@/lib/bookings/bookingStatus";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const fromMinutes = (total: number) =>
  `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

type Step = "menu" | "move" | "delete";

/**
 * The small window a long press (or right click) on a booking in the calendar
 * opens, like the doctor's old program: repeat the visit, move it, delete it.
 */
export default function BookingActionMenu({
  booking,
  busy,
  onClose,
  onRepeat,
  onMove,
  onDelete
}: {
  booking: Booking;
  busy: boolean;
  onClose: () => void;
  /** A new booking with the same client and procedures (the doctor picks day and time). */
  onRepeat: (booking: Booking) => void;
  /** Same length, another day or start time. */
  onMove: (booking: Booking, date: string, startTime: string, endTime: string) => void;
  /** A finished visit leaves the calendar; a future one is cancelled and the client told. */
  onDelete: (booking: Booking, finished: boolean) => void;
}) {
  const { language, t } = useLanguage();
  const c = t.calendar;
  const [step, setStep] = useState<Step>("menu");
  const [date, setDate] = useState(booking.date);
  const [startTime, setStartTime] = useState(booking.startTime);

  const finished = booking.status === "completed" || booking.status === "no_show" || booking.status === "cancelled";
  const canMove = !finished;
  const canDelete = finished || canTransition(booking.status, "cancelled");
  const duration = Math.max(15, toMinutes(booking.endTime) - toMinutes(booking.startTime));
  const clientName = `${booking.firstName} ${booking.lastName}`.trim();
  const services = booking.servicesSnapshot.map((service) => service.name[language]).join(", ");

  const saveMove = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onMove(booking, date, startTime, fromMinutes(toMinutes(startTime) + duration));
  };

  const option = (
    key: string,
    label: string,
    hint: string,
    Icon: typeof Repeat,
    onClick: () => void,
    disabled = false,
    danger = false
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-pearl disabled:opacity-40 ${danger ? "text-red-700" : "text-ink"}`}
      data-testid={`booking-menu-${key}`}
    >
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${danger ? "bg-red-50" : "bg-pearl"}`}
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold">{label}</span>
        <span className={`block text-xs ${danger ? "text-red-700/70" : "text-graphite/60"}`}>{hint}</span>
      </span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 px-0 sm:items-center sm:px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      data-testid="booking-menu-backdrop"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-menu-title"
        className="w-full overflow-hidden rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] shadow-premium sm:max-w-md sm:rounded-3xl"
        data-testid="booking-menu"
      >
        <div className="flex items-start justify-between gap-3 bg-ink px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 id="booking-menu-title" className="text-lg font-semibold">
              {step === "move" ? c.bookingMenuMove : step === "delete" ? c.bookingMenuDelete : c.bookingMenuTitle}
            </h2>
            <p className="mt-0.5 truncate text-sm font-semibold text-white/85">{clientName}</p>
            <p className="truncate text-xs text-white/70">
              {formatDateTitle(parseDateKey(booking.date), language)} · {booking.startTime}–{booking.endTime}
              {services ? ` · ${services}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white disabled:opacity-50"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {step === "menu" ? (
          <>
            <div className="divide-y divide-champagne/60 bg-white">
              {option("repeat", c.bookingMenuRepeat, c.bookingMenuRepeatHint, Repeat, () => onRepeat(booking))}
              {option("move", c.bookingMenuMove, c.bookingMenuMoveHint, CalendarClock, () => setStep("move"), !canMove)}
              {option("delete", c.bookingMenuDelete, c.bookingMenuDeleteHint, Trash2, () => setStep("delete"), !canDelete, true)}
            </div>
            <div className="flex justify-end border-t border-champagne/60 px-4 py-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-champagne/70 bg-white px-5 text-sm font-semibold text-ink"
                data-testid="booking-menu-cancel"
              >
                {t.common.cancel}
              </button>
            </div>
          </>
        ) : null}

        {step === "move" ? (
          <form onSubmit={saveMove} className="grid gap-4 p-5" data-testid="booking-menu-move-form">
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="field-label">{c.bookingMenuNewDate}</span>
                <input
                  type="date"
                  className="field-control"
                  value={date}
                  required
                  onChange={(event) => setDate(event.target.value)}
                  data-testid="booking-menu-move-date"
                />
              </label>
              <label>
                <span className="field-label">{c.bookingMenuNewTime}</span>
                <input
                  type="time"
                  step={900}
                  className="field-control"
                  value={startTime}
                  required
                  onChange={(event) => setStartTime(event.target.value)}
                  data-testid="booking-menu-move-time"
                />
              </label>
            </div>
            <p className="text-xs text-graphite/65">
              {fill(c.bookingMenuDuration, { minutes: duration })} · {startTime}–{fromMinutes(toMinutes(startTime || "00:00") + duration)}
            </p>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep("menu")}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.dayPlan.back}
              </button>
              <button
                type="submit"
                disabled={busy || !date || !startTime}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="booking-menu-move-save"
              >
                {c.bookingMenuMoveSave}
              </button>
            </div>
          </form>
        ) : null}

        {step === "delete" ? (
          <div className="grid gap-4 p-5" data-testid="booking-menu-delete-confirm">
            <p className="text-sm font-semibold text-ink">{finished ? c.bookingMenuDeletePast : c.bookingMenuDeleteFuture}</p>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep("menu")}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.dayPlan.back}
              </button>
              <button
                type="button"
                onClick={() => onDelete(booking, finished)}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-red-600 px-6 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="booking-menu-delete-yes"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {c.bookingMenuDelete}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
