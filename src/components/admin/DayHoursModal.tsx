"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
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

/** An on/off switch row, like the doctor's old program (Jan 2027). */
function SwitchRow({
  label,
  checked,
  onChange,
  testId,
  disabled
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  testId: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className="flex min-h-14 disabled:opacity-50 w-full items-center justify-between gap-4 px-4 text-left text-base font-semibold text-ink"
      data-testid={testId}
    >
      <span>{label}</span>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${checked ? "bg-ink" : "bg-graphite/25"}`}
        aria-hidden="true"
      >
        <span className={`absolute h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/**
 * One day's hours from the calendar (tap on the day at the top): two
 * switches, "Day off" and "Special hours" (with breaks); both off means the
 * weekly schedule. Bookings that no longer fit are shown for confirmation
 * before anything is saved; then they are cancelled and the clients asked to
 * rebook.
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
  const [dayOff, setDayOff] = useState(false);
  const [special, setSpecial] = useState(false);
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
          setDayOff(false);
          setSpecial(true);
          setHours({ startTime: schedule.startTime, endTime: schedule.endTime });
          setBreaks(schedule.breaks);
        } else {
          setDayOff(override ? true : !day?.enabled);
          setSpecial(false);
          setHours({ startTime: day?.startTime ?? "10:00", endTime: day?.endTime ?? "19:00" });
          setBreaks(day?.breaks ?? []);
        }
      })
      .catch(() => setWeekly(null));
  }, [dateKey, schedule]);

  const weeklyWorks = Boolean(weekly?.enabled);

  // The switches exclude each other; with both off the weekly schedule applies,
  // so on a weekly day off one of them stays on.
  const changeDayOff = (value: boolean) => {
    setDayOff(value);
    if (value) setSpecial(false);
    else if (!weeklyWorks) setSpecial(true);
  };
  const changeSpecial = (value: boolean) => {
    setSpecial(value);
    if (value) setDayOff(false);
    else if (!weeklyWorks) setDayOff(true);
  };

  /** What this day becomes: other hours, a day off, or null = the weekly schedule. */
  const plannedHours = () =>
    special
      ? { enabled: true, ...hours, breaks, reason: reason.trim() || undefined }
      : dayOff && weeklyWorks
        ? { enabled: false, ...hours, breaks: [], reason: reason.trim() || undefined }
        : null;

  const submit = async (confirmedBookingIds: string[]) => {
    const planned = plannedHours();
    if (!planned && !schedule?.override) {
      // Nothing to change: the day already follows the weekly schedule.
      onClose();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch("/api/admin/calendar/day-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: dateKey,
          hours: planned,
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
    void submit([]);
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
        className="max-h-[92vh] w-full overflow-hidden rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] shadow-premium sm:max-w-lg sm:rounded-3xl"
        data-testid="day-hours-modal"
      >
        <div className="flex items-center justify-between gap-4 bg-ink px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 id="day-hours-title" className="text-xl font-semibold">
              {formatDateTitle(parseDateKey(dateKey), language)}
            </h2>
            {affected ? <p className="mt-0.5 text-sm font-semibold text-white/80">{d.affectedTitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={moved ? () => onSaved(d.saved) : onClose}
            disabled={busy}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white disabled:opacity-50"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[calc(92vh-4.5rem)] overflow-y-auto p-5">

        {moved ? (
          <div data-testid="day-hours-results">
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
          <div className="grid gap-4" data-testid="day-hours-affected">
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
          <form onSubmit={save} className="grid gap-4">
            <div className="divide-y divide-champagne/60 overflow-hidden rounded-2xl border border-champagne/60 bg-white">
              {/* Locked until the weekly hours are known: they decide what "both off" means. */}
              <SwitchRow label={d.modeOff} checked={dayOff} onChange={changeDayOff} testId="day-hours-toggle-off" disabled={weekly === undefined || busy} />
              <SwitchRow label={d.specialHours} checked={special} onChange={changeSpecial} testId="day-hours-toggle-special" disabled={weekly === undefined || busy} />
            </div>

            {special ? (
              <div className="grid gap-4" data-testid="day-hours-special">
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
              </div>
            ) : null}

            <p className="text-xs text-graphite/65" data-testid="day-hours-weekly">
              {weekly === undefined ? t.common.loading : fill(d.weeklyHours, { hours: weeklyText })}
            </p>

            {plannedHours() ? (
              <label>
                <span className="field-label">{d.reason}</span>
                <input className="field-control" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} data-testid="day-hours-reason" />
              </label>
            ) : null}

            {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-champagne/70 bg-white px-5 py-3 text-sm font-semibold text-ink disabled:opacity-50"
                data-testid="day-hours-cancel"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={busy || weekly === undefined}
                className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="day-hours-save"
              >
                {d.save}
              </button>
            </div>
          </form>
        )}
        </div>
      </section>
    </div>
  );
}
