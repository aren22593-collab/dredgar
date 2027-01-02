"use client";

import { type FormEvent, useState } from "react";
import { CalendarDays, ExternalLink, Trash2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { CalendarDaySchedule } from "@/lib/availability/calendarSchedule";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

export type GoogleEventDraft = CalendarDaySchedule["googleEvents"][number] & { date: string };

/**
 * One of the doctor's own Google Calendar events, opened from the admin
 * calendar: change its title, day and time, or delete it. Everything goes to
 * Google Calendar too (Aren, Jan 2, 2027).
 */
export default function GoogleEventModal({
  event,
  onClose,
  onSaved
}: {
  event: GoogleEventDraft;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const { language, t } = useLanguage();
  const c = t.calendar;
  const d = t.dayPlan;
  const [summary, setSummary] = useState(event.summary);
  const [date, setDate] = useState(event.date);
  const [wholeDay, setWholeDay] = useState(event.allDay);
  const [startTime, setStartTime] = useState(event.allDay ? "09:00" : event.startTime);
  const [endTime, setEndTime] = useState(event.allDay ? "10:00" : event.endTime === "24:00" ? "23:59" : event.endTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const request = async (init: RequestInit) => {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch("/api/admin/google/events", {
        ...init,
        headers: { "Content-Type": "application/json" }
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t.clients.somethingWentWrong);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    const when = event.multiDay
      ? undefined
      : { date, allDay: wholeDay, ...(wholeDay ? {} : { startTime, endTime }) };
    if (await request({ method: "PATCH", body: JSON.stringify({ id: event.id, summary, when }) })) {
      onSaved(c.googleSaved);
    }
  };

  const remove = async () => {
    if (!window.confirm(c.googleDeleteConfirm)) {
      return;
    }
    if (await request({ method: "DELETE", body: JSON.stringify({ id: event.id }) })) {
      onSaved(c.googleDeleted);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="google-event-title">
      <form
        onSubmit={save}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-premium sm:max-w-lg sm:rounded-3xl sm:p-6"
        data-testid="google-event-modal"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="google-event-title" className="flex items-start gap-2 text-2xl font-semibold">
              <CalendarDays className="mt-1.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
              {c.googleEditTitle}
            </h2>
            <p className="mt-1 text-sm font-semibold text-graphite/70">{formatDateTitle(parseDateKey(event.date), language)}</p>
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

        <p className="mt-4 rounded-2xl bg-blue-50 p-3 text-sm text-blue-900">
          {event.recurring ? c.googleRecurringHint : c.googleEditHint}
        </p>

        <div className="mt-4 grid gap-4">
          <label>
            <span className="field-label">{c.googleEventName}</span>
            <input
              className="field-control"
              value={summary}
              required
              maxLength={300}
              onChange={(inputEvent) => setSummary(inputEvent.target.value)}
              data-testid="google-event-summary"
            />
          </label>
          {event.multiDay ? null : (
            <>
              <label>
                <span className="field-label">{c.date}</span>
                <input type="date" className="field-control" value={date} required onChange={(inputEvent) => setDate(inputEvent.target.value)} data-testid="google-event-date" />
              </label>
              <label className="flex min-h-11 items-center gap-3 rounded-2xl bg-white/80 px-3 py-2 text-sm font-semibold">
                <input type="checkbox" checked={wholeDay} onChange={(inputEvent) => setWholeDay(inputEvent.target.checked)} data-testid="google-event-whole-day" />
                {d.noteWholeDay}
              </label>
              {wholeDay ? null : (
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="field-label">{d.noteFrom}</span>
                    <input type="time" className="field-control" value={startTime} required onChange={(inputEvent) => setStartTime(inputEvent.target.value)} data-testid="google-event-start" />
                  </label>
                  <label>
                    <span className="field-label">{d.noteTo}</span>
                    <input type="time" className="field-control" value={endTime} required onChange={(inputEvent) => setEndTime(inputEvent.target.value)} data-testid="google-event-end" />
                  </label>
                </div>
              )}
            </>
          )}
          {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" data-testid="google-event-error">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !summary.trim() || (!wholeDay && !event.multiDay && startTime >= endTime)}
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              data-testid="google-event-save"
            >
              {c.googleSave}
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
              data-testid="google-event-delete"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {c.googleDelete}
            </button>
          </div>
          {event.htmlLink ? (
            <a
              href={event.htmlLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink"
              data-testid="google-event-open"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {c.googleOpen}
            </a>
          ) : null}
        </div>
      </form>
    </div>
  );
}
