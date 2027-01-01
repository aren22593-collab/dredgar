"use client";

import { useEffect } from "react";
import { CalendarPlus, StickyNote, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

/**
 * First step of "add" in the calendar: the doctor picks a personal event
 * or a client booking, and only then the matching window opens.
 */
export default function AddChoiceModal({
  dateKey,
  startTime,
  onClose,
  onChooseBooking,
  onChooseEvent
}: {
  dateKey: string;
  startTime?: string;
  onClose: () => void;
  onChooseBooking: () => void;
  onChooseEvent: () => void;
}) {
  const { language, t } = useLanguage();
  const c = t.calendar;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const choiceClass =
    "flex w-full items-start gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition active:scale-[0.99]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-choice-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="w-full rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-premium sm:max-w-md sm:rounded-3xl sm:p-6"
        data-testid="add-choice-modal"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-choice-title" className="text-2xl font-semibold">
              {c.addWhat}
            </h2>
            <p className="mt-1 text-sm font-semibold text-graphite/70">
              {formatDateTitle(parseDateKey(dateKey), language)}
              {startTime ? `, ${startTime}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-ink shadow-sm"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-3">
          <button
            type="button"
            onClick={onChooseBooking}
            className={`${choiceClass} border-sage/40`}
            data-testid="add-choice-booking"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-white">
              <CalendarPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-semibold text-ink">{c.addClientBooking}</span>
              <span className="mt-0.5 block text-sm text-graphite/65">{c.addClientBookingHint}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onChooseEvent}
            className={`${choiceClass} border-amber-200`}
            data-testid="add-choice-event"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <StickyNote className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-semibold text-ink">{c.addPersonalEvent}</span>
              <span className="mt-0.5 block text-sm text-graphite/65">{c.addPersonalEventHint}</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
