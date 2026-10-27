"use client";

import { type FormEvent, useEffect, useState } from "react";
import { CalendarCog, Plus, Trash2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { CalendarDaySchedule } from "@/lib/availability/calendarSchedule";
import type { AffectedBooking, DayPlanResult, MovedBookingResult } from "@/lib/calendar/dayPlan";
import type { WorkingHours } from "@/types/domain";
import { ChannelBadge } from "@/components/ChannelIcon";
import { formatDateTitle, parseDateKey } from "./calendarUtils";

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);

type Range = { startTime: string; endTime: string };

const sentStatuses = new Set(["sent", "sent_sms_fallback"]);

/**
 * One day's hours from the calendar: a day off or other hours (with breaks).
 * Bookings that no longer fit are shown for confirmation before anything is
 * saved; then they are cancelled and the clients asked to rebook.
 */
export default function DayHoursModal({
  dateKey,
  schedule,
  onClose,
  onSaved
}: {
  dateKey: string;
  schedule?: CalendarDaySchedule;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const { language, t } = useLanguage();
  const d = t.dayPlan;
  const [weekly, setWeekly] = useState<WorkingHours | null | undefined>(undefined);
  const [enabled, setEnabled] = useState(true);
  const [hours, setHours] = useState<Range>({ startTime: "10:00", endTime: "19:00" });
  const [breaks, setBreaks] = useState<Range[]>([]);
  const [reason, setReason] = useState(schedule?.override?.reason ?? "");
  const [notify, setNotify] = useState(true);
  const [affected, setAffected] = useState<AffectedBooking[] | null>(null);
  const [moved, setMoved] = useState<MovedBookingResult[] | null>(null);
  // When the results came: a queued message due later waits for the quiet hours to end.
  const [movedAt, setMovedAt] = useState(0);
  const [noBookingLink, setNoBookingLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resetRequested, setResetRequested] = useState(false);

  // The weekly hours of this weekday: shown for reference and used as the
  // starting values when the day has no change of its own yet.
  useEffect(() => {
    adminFetch("/api/admin/schedule")
      .then((response) => response.json())
      .then((data: { workingHours?: WorkingHours[] }) => {
        const dayOfWeek = parseDateKey(dateKey).getDay();
        const day = data.workingHours?.find((item) => item.dayOfWeek === dayOfWeek) ?? null;
        setWeekly(day);
        const override = schedule?.override;
        if (override?.enabled && schedule?.startTime && schedule.endTime) {
          setEnabled(true);
          setHours({ startTime: schedule.startTime, endTime: schedule.endTime });
          setBreaks(schedule.breaks);
        } else {
          setEnabled(override ? false : Boolean(day?.enabled));
          setHours({ startTime: day?.startTime ?? "10:00", endTime: day?.endTime ?? "19:00" });
          setBreaks(day?.breaks ?? []);
        }
      })
      .catch(() => setWeekly(null));
  }, [dateKey, schedule]);

  const submit = async (confirmedBookingIds: string[], reset = resetRequested) => {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch("/api/admin/calendar/day-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: dateKey,
          hours: reset ? null : { enabled, ...hours, breaks: enabled ? breaks : [], reason: reason.trim() || undefined },
          confirmedBookingIds,
          notify
        })
      });
      const data = (await response.json()) as DayPlanResult & { success?: boolean };
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      if (data.status === "needs_confirmation") {
        setAffected(data.affected);
        return;
      }
      if (data.moved.length) {
        setMovedAt(Date.now());
        setNoBookingLink(data.noBookingLink === true);
        setMoved(data.moved);
        return;
      }
      onSaved(d.saved);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t.clients.somethingWentWrong);
    } finally {
      setBusy(false);
    }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResetRequested(false);
    void submit([], false);
  };

  const resetToWeekly = () => {
    setResetRequested(true);
    void submit([], true);
  };

  const weeklyText = weekly?.enabled
    ? `${weekly.startTime}–${weekly.endTime}${weekly.breaks.length ? ` (${weekly.breaks.map((item) => `${item.startTime}–${item.endTime}`).join(", ")})` : ""}`
    : d.weeklyOff;

  const resultText = (result: MovedBookingResult) => {
    if (result.status === "not_notified" || result.status === "not_cancelled") {
      return d[`status_${result.status}`];
    }
    if (result.status === "queued") {
      return result.scheduledAt && new Date(result.scheduledAt).getTime() > movedAt + 60_000
        ? fill(t.groupMessage.status_queued, {
            time: new Date(result.scheduledAt).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })
          })
        : t.groupMessage.status_queuedOff;
    }
    return t.groupMessage[`status_${result.status}`];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="day-hours-title">
      <section
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 shadow-premium sm:max-w-2xl sm:rounded-3xl sm:p-6"
        data-testid="day-hours-modal"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="day-hours-title" className="flex items-start gap-2 text-2xl font-semibold">
              <CalendarCog className="mt-1.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {affected ? d.affectedTitle : d.dayHoursTitle}
            </h2>
            <p className="mt-1 text-sm font-semibold text-graphite/70">{formatDateTitle(parseDateKey(dateKey), language)}</p>
          </div>
          <button
            type="button"
            onClick={moved ? () => onSaved(d.saved) : onClose}
            disabled={busy}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-ink shadow-sm disabled:opacity-50"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {moved ? (
          <div className="mt-5" data-testid="day-hours-results">
            <h3 className="text-lg font-semibold">{d.resultTitle}</h3>
            <p className="mt-1 text-sm font-semibold">{fill(d.resultMoved, { count: moved.length })}</p>
            {noBookingLink ? (
              <p className="mt-1 text-sm text-amber-800" data-testid="day-hours-no-link">
                {d.noBookingLink}
              </p>
            ) : null}
            <div className="mt-3 overflow-x-auto rounded-2xl border border-champagne/60 bg-white">
              <table className="w-full table-fixed text-left text-sm sm:table-auto sm:min-w-[520px]">
                <thead className="bg-pearl text-xs uppercase tracking-[0.12em] text-graphite/60">
                  <tr>
                    <th className="px-3 py-2 [overflow-wrap:anywhere]">{d.columnVisit}</th>
                    <th className="w-32 px-3 py-2 [overflow-wrap:anywhere] sm:w-auto">{t.groupMessage.columnChannel}</th>
                    <th className="px-3 py-2 [overflow-wrap:anywhere]">{t.groupMessage.columnResult}</th>
                  </tr>
                </thead>
                <tbody>
                  {moved.map((result) => (
                    <tr key={result.bookingId} className="border-t border-champagne/40" data-testid={`day-hours-result-${result.bookingId}`}>
                      <td className="px-3 py-2 font-semibold [overflow-wrap:anywhere]">
                        {result.startTime}–{result.endTime} · {result.clientName}
                      </td>
                      <td className="px-3 py-2">
                        <ChannelBadge channel={result.channel} />
                      </td>
                      <td className={`px-3 py-2 font-semibold [overflow-wrap:anywhere] ${sentStatuses.has(result.status) ? "text-emerald-700" : result.status === "queued" || result.status === "retrying" || result.status === "not_notified" ? "text-amber-700" : "text-[#7A342F]"}`}>
                        {resultText(result)}
                        {result.error && !sentStatuses.has(result.status) ? (
                          <span className="block text-xs font-normal text-graphite/60">{result.error}</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() => onSaved(d.saved)}
              className="mt-5 min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white"
            >
              {t.common.close}
            </button>
          </div>
        ) : affected ? (
          <div className="mt-5 grid gap-4" data-testid="day-hours-affected">
            <p className="rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              {fill(d.affectedHint, { count: affected.length })}
            </p>
            <ul className="grid gap-2">
              {affected.map((booking) => (
                <li key={booking.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-champagne/60 bg-white px-3 py-2 text-sm" data-testid={`day-hours-affected-${booking.id}`}>
                  <span>
                    <span className="font-bold">{booking.startTime}–{booking.endTime}</span>{" "}
                    <span className="font-semibold">{`${booking.firstName} ${booking.lastName}`.trim()}</span>
                    <span className="block text-xs text-graphite/65">
                      {booking.phone} · {t.status[booking.status]}
                      {booking.services.length ? ` · ${booking.services.map((service) => service.name[language]).join(", ")}` : ""}
                    </span>
                  </span>
                  <ChannelBadge channel={booking.channel} />
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-3 rounded-2xl bg-white/80 px-3 py-3 text-sm font-semibold">
              <input type="checkbox" className="mt-0.5" checked={notify} onChange={(event) => setNotify(event.target.checked)} data-testid="day-hours-notify" />
              {d.notifyClients}
            </label>
            {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void submit(affected.map((booking) => booking.id))}
                disabled={busy}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="day-hours-confirm"
              >
                {d.confirmMove}
              </button>
              <button
                type="button"
                onClick={() => setAffected(null)}
                disabled={busy}
                className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-champagne/70 bg-white px-5 py-3 text-sm font-semibold text-ink disabled:opacity-50"
              >
                {d.back}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={save} className="mt-5 grid gap-4">
            <p className="rounded-2xl bg-white/80 p-3 text-sm text-graphite/80">
              {weekly === undefined ? t.common.loading : fill(d.weeklyHours, { hours: weeklyText })}
              <span className="mt-1 block text-xs text-graphite/60">{d.dayHoursHint}</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {([true, false] as const).map((value) => (
                <label key={String(value)} className="flex min-h-11 items-center gap-3 rounded-2xl bg-white/80 px-3 py-2 text-sm font-semibold">
                  <input
                    type="radio"
                    name="day-hours-mode"
                    checked={enabled === value}
                    onChange={() => setEnabled(value)}
                    data-testid={value ? "day-hours-mode-working" : "day-hours-mode-off"}
                  />
                  {value ? d.modeWorking : d.modeOff}
                </label>
              ))}
            </div>

            {enabled ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="field-label">{d.workStart}</span>
                    <input type="time" className="field-control" required value={hours.startTime} onChange={(event) => setHours({ ...hours, startTime: event.target.value })} data-testid="day-hours-start" />
                  </label>
                  <label>
                    <span className="field-label">{d.workEnd}</span>
                    <input type="time" className="field-control" required value={hours.endTime} onChange={(event) => setHours({ ...hours, endTime: event.target.value })} data-testid="day-hours-end" />
                  </label>
                </div>
                <fieldset className="grid gap-2">
                  <legend className="field-label">{d.breaks}</legend>
                  {breaks.map((item, index) => (
                    <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                      <input
                        type="time"
                        className="field-control"
                        required
                        value={item.startTime}
                        aria-label={`${d.breaks} ${index + 1}: ${d.workStart}`}
                        onChange={(event) => setBreaks(breaks.map((other, i) => (i === index ? { ...other, startTime: event.target.value } : other)))}
                      />
                      <input
                        type="time"
                        className="field-control"
                        required
                        value={item.endTime}
                        aria-label={`${d.breaks} ${index + 1}: ${d.workEnd}`}
                        onChange={(event) => setBreaks(breaks.map((other, i) => (i === index ? { ...other, endTime: event.target.value } : other)))}
                      />
                      <button
                        type="button"
                        onClick={() => setBreaks(breaks.filter((_, i) => i !== index))}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-champagne/70 bg-white text-graphite"
                        aria-label={d.removeBreak}
                        title={d.removeBreak}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBreaks([...breaks, { startTime: "13:00", endTime: "14:00" }])}
                    disabled={breaks.length >= 10}
                    className="inline-flex min-h-11 w-fit items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {d.addBreak}
                  </button>
                </fieldset>
              </>
            ) : null}

            <label>
              <span className="field-label">{d.reason}</span>
              <input className="field-control" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} data-testid="day-hours-reason" />
            </label>

            {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy || weekly === undefined}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="day-hours-save"
              >
                {d.save}
              </button>
              {schedule?.override ? (
                <button
                  type="button"
                  onClick={resetToWeekly}
                  disabled={busy}
                  className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-champagne/70 bg-white px-4 py-3 text-sm font-semibold text-ink disabled:opacity-50"
                  data-testid="day-hours-reset"
                >
                  {d.resetWeekly}
                </button>
              ) : null}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
