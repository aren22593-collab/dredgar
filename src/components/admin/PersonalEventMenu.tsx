"use client";

import { type FormEvent, useState } from "react";
import { ArrowLeft, CalendarClock, Trash2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { CalendarDaySchedule } from "@/lib/availability/calendarSchedule";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

type DayNote = CalendarDaySchedule["notes"][number];
type GoogleEvent = CalendarDaySchedule["googleEvents"][number];

/** What a long press on a personal event in the calendar opens the menu for. */
export type PersonalMenuTarget =
  | { kind: "note"; date: string; note: DayNote }
  | { kind: "google"; date: string; event: GoogleEvent };

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const fromMinutes = (total: number) =>
  `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

type Step = "menu" | "move" | "delete";

/**
 * The small window a long press (or right click) on one of the doctor's
 * personal events opens: move it or delete it (Aren, Jan 2, 2027). Works for
 * the app's own notes and for his Google Calendar events (those change in
 * Google Calendar too).
 */
export default function PersonalEventMenu({
  target,
  onClose,
  onDone
}: {
  target: PersonalMenuTarget;
  onClose: () => void;
  /** Called with the notice text after a move or a delete. */
  onDone: (text: string) => void;
}) {
  const { language, t } = useLanguage();
  const c = t.calendar;
  const [step, setStep] = useState<Step>("menu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const title = target.kind === "note" ? target.note.text : target.event.summary || c.googleEvent;
  const start = target.kind === "note" ? target.note.startTime : target.event.allDay ? undefined : target.event.startTime;
  const endRaw = target.kind === "note" ? target.note.endTime : target.event.allDay ? undefined : target.event.endTime;
  const end = endRaw === "24:00" ? "23:59" : endRaw;
  const timed = Boolean(start && end);
  const duration = timed ? Math.max(15, toMinutes(end!) - toMinutes(start!)) : 0;
  const canMove = !(target.kind === "google" && target.event.multiDay);

  const [date, setDate] = useState(target.date);
  const [startTime, setStartTime] = useState(start ?? "09:00");
  const newEnd = timed ? fromMinutes(Math.min(toMinutes(startTime || "00:00") + duration, 23 * 60 + 59)) : undefined;

  const request = async (url: string, init: RequestInit) => {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch(url, { ...init, headers: { "Content-Type": "application/json" } });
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

  const saveMove = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const done =
      target.kind === "note"
        ? await request(`/api/admin/calendar/notes/${encodeURIComponent(target.note.id)}`, {
            method: "PUT",
            body: JSON.stringify({ date, text: target.note.text, ...(timed ? { startTime, endTime: newEnd } : {}) })
          })
        : await request("/api/admin/google/events", {
            method: "PATCH",
            body: JSON.stringify({
              id: target.event.id,
              summary: target.event.summary,
              when: { date, allDay: !timed, ...(timed ? { startTime, endTime: newEnd } : {}) }
            })
          });
    if (done) onDone(c.eventMenuMoved);
  };

  const remove = async () => {
    const done =
      target.kind === "note"
        ? await request(`/api/admin/calendar/notes/${encodeURIComponent(target.note.id)}`, { method: "DELETE" })
        : await request("/api/admin/google/events", { method: "DELETE", body: JSON.stringify({ id: target.event.id }) });
    if (done) onDone(c.eventMenuDeleted);
  };

  const option = (key: string, label: string, hint: string, Icon: typeof Trash2, onClick: () => void, disabled = false, danger = false) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-pearl disabled:opacity-40 ${danger ? "text-red-700" : "text-ink"}`}
      data-testid={`personal-menu-${key}`}
    >
      <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${danger ? "bg-red-50" : "bg-pearl"}`} aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold">{label}</span>
        <span className={`block text-xs ${danger ? "text-red-700/70" : "text-graphite/60"}`}>{hint}</span>
      </span>
    </button>
  );

  const back = (
    <button
      type="button"
      onClick={() => {
        setStep("menu");
        setError("");
      }}
      disabled={busy}
      className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink disabled:opacity-50"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t.dayPlan.back}
    </button>
  );

  const errorLine = error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 px-0 sm:items-center sm:px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      data-testid="personal-menu-backdrop"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="personal-menu-title"
        className="w-full overflow-hidden rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] shadow-premium sm:max-w-md sm:rounded-3xl"
        data-testid="personal-menu"
      >
        <div className="flex items-start justify-between gap-3 bg-ink px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 id="personal-menu-title" className="text-lg font-semibold">
              {step === "move" ? c.eventMenuMove : step === "delete" ? c.eventMenuDelete : c.bookingMenuTitle}
            </h2>
            <p className="mt-0.5 truncate text-sm font-semibold text-white/85">{title}</p>
            <p className="truncate text-xs text-white/70">
              {formatDateTitle(parseDateKey(target.date), language)}
              {timed ? ` · ${start}–${endRaw}` : ""}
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
              {option("move", c.eventMenuMove, c.eventMenuMoveHint, CalendarClock, () => setStep("move"), !canMove)}
              {option("delete", c.eventMenuDelete, c.eventMenuDeleteHint, Trash2, () => setStep("delete"), false, true)}
            </div>
            <div className="flex justify-end border-t border-champagne/60 px-4 py-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-champagne/70 bg-white px-5 text-sm font-semibold text-ink"
                data-testid="personal-menu-cancel"
              >
                {t.common.cancel}
              </button>
            </div>
          </>
        ) : null}

        {step === "move" ? (
          <form onSubmit={saveMove} className="grid gap-4 p-5" data-testid="personal-menu-move-form">
            <div className={timed ? "grid grid-cols-2 gap-3" : "grid"}>
              <label>
                <span className="field-label">{c.bookingMenuNewDate}</span>
                <input
                  type="date"
                  className="field-control"
                  value={date}
                  required
                  onChange={(event) => setDate(event.target.value)}
                  data-testid="personal-menu-move-date"
                />
              </label>
              {timed ? (
                <label>
                  <span className="field-label">{c.bookingMenuNewTime}</span>
                  <input
                    type="time"
                    step={900}
                    className="field-control"
                    value={startTime}
                    required
                    onChange={(event) => setStartTime(event.target.value)}
                    data-testid="personal-menu-move-time"
                  />
                </label>
              ) : null}
            </div>
            <p className="text-xs text-graphite/65">
              {timed ? `${c.bookingMenuDuration.replace("{minutes}", String(duration))} · ${startTime}–${newEnd}` : c.eventMenuMoveDay}
            </p>
            {errorLine}
            <div className="flex justify-between gap-2">
              {back}
              <button
                type="submit"
                disabled={busy || !date || (timed && !startTime)}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="personal-menu-move-save"
              >
                {c.bookingMenuMoveSave}
              </button>
            </div>
          </form>
        ) : null}

        {step === "delete" ? (
          <div className="grid gap-4 p-5" data-testid="personal-menu-delete-confirm">
            <p className="text-sm font-semibold text-ink">
              {target.kind === "note" ? c.eventMenuDeleteNote : c.eventMenuDeleteGoogle}
              {target.kind === "google" && target.event.recurring ? ` ${c.eventMenuDeleteRepeating}` : ""}
            </p>
            {errorLine}
            <div className="flex justify-between gap-2">
              {back}
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-red-600 px-6 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="personal-menu-delete-yes"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {c.eventMenuDelete}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
