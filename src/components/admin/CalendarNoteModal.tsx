"use client";

import { type FormEvent, useState } from "react";
import { StickyNote, Trash2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

export type CalendarNoteDraft = {
  id?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  text: string;
};

const addMinutes = (time: string, minutes: number) => {
  const [hours, mins] = time.split(":").map(Number);
  const total = Math.min(23 * 60 + 59, hours * 60 + mins + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** Add, edit or delete one of the doctor's private calendar notes. */
export default function CalendarNoteModal({
  note,
  onClose,
  onSaved
}: {
  note: CalendarNoteDraft;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const { language, t } = useLanguage();
  const d = t.dayPlan;
  const [date, setDate] = useState(note.date);
  const [wholeDay, setWholeDay] = useState(!note.startTime);
  const [startTime, setStartTime] = useState(note.startTime ?? "12:00");
  const [endTime, setEndTime] = useState(note.endTime ?? addMinutes(note.startTime ?? "12:00", 30));
  const [text, setText] = useState(note.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const request = async (url: string, init: RequestInit) => {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch(url, init);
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

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = JSON.stringify({ date, text, ...(wholeDay ? {} : { startTime, endTime }) });
    const saved = await request(note.id ? `/api/admin/calendar/notes/${encodeURIComponent(note.id)}` : "/api/admin/calendar/notes", {
      method: note.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body
    });
    if (saved) {
      onSaved(d.noteSaved);
    }
  };

  const remove = async () => {
    if (!note.id || !window.confirm(d.noteDeleteConfirm)) {
      return;
    }
    if (await request(`/api/admin/calendar/notes/${encodeURIComponent(note.id)}`, { method: "DELETE" })) {
      onSaved(d.noteDeleted);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="calendar-note-title">
      <form
        onSubmit={save}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 shadow-premium sm:max-w-lg sm:rounded-3xl sm:p-6"
        data-testid="calendar-note-modal"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="calendar-note-title" className="flex items-start gap-2 text-2xl font-semibold">
              <StickyNote className="mt-1.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              {note.id ? d.noteTitleEdit : d.noteTitleNew}
            </h2>
            <p className="mt-1 text-sm font-semibold text-graphite/70">{formatDateTitle(parseDateKey(date), language)}</p>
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

        <p className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{d.noteHint}</p>

        <div className="mt-4 grid gap-4">
          <label>
            <span className="field-label">{d.noteText}</span>
            <textarea
              className="field-control min-h-28"
              value={text}
              required
              maxLength={1000}
              onChange={(event) => setText(event.target.value)}
              autoFocus={!note.id}
              data-testid="calendar-note-text"
            />
          </label>
          <label>
            <span className="field-label">{t.calendar.date}</span>
            <input type="date" className="field-control" value={date} required onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-2xl bg-white/80 px-3 py-2 text-sm font-semibold">
            <input type="checkbox" checked={wholeDay} onChange={(event) => setWholeDay(event.target.checked)} data-testid="calendar-note-whole-day" />
            {d.noteWholeDay}
          </label>
          {wholeDay ? null : (
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="field-label">{d.noteFrom}</span>
                <input type="time" className="field-control" value={startTime} required onChange={(event) => setStartTime(event.target.value)} data-testid="calendar-note-start" />
              </label>
              <label>
                <span className="field-label">{d.noteTo}</span>
                <input type="time" className="field-control" value={endTime} required onChange={(event) => setEndTime(event.target.value)} data-testid="calendar-note-end" />
              </label>
            </div>
          )}
          {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              data-testid="calendar-note-save"
            >
              {d.save}
            </button>
            {note.id ? (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
                data-testid="calendar-note-delete"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {d.noteDelete}
              </button>
            ) : null}
          </div>
        </div>
      </form>
    </div>
  );
}
