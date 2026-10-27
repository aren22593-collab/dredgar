import { addDays, minutesFromTime } from "@/lib/availability/time";
import { clinicToUtc, utcToClinic } from "@/lib/time/clinicTime";
import type { Settings } from "@/types/domain";

/** Default clinic time for "see you tomorrow?" reminders, the day before. */
export const DEFAULT_REMINDER_TIME = "18:00";
/** No messages to clients between these clinic times (the night). */
export const DEFAULT_QUIET_HOURS_START = "21:00";
export const DEFAULT_QUIET_HOURS_END = "09:00";

export type MessagingTimes = {
  reminderTime: string;
  reminderDaysBefore: number;
  quietHoursStart: string;
  quietHoursEnd: string;
};

/** Reminder and quiet-hour settings with the defaults filled in. */
export const messagingTimes = (settings: Settings): MessagingTimes => ({
  reminderTime: settings.reminderTime ?? DEFAULT_REMINDER_TIME,
  reminderDaysBefore: settings.smsReminderOffsets?.[0] ?? 1,
  quietHoursStart: settings.quietHoursStart ?? DEFAULT_QUIET_HOURS_START,
  quietHoursEnd: settings.quietHoursEnd ?? DEFAULT_QUIET_HOURS_END
});

/**
 * Whether a clinic wall-clock time (minutes since midnight) falls in the quiet
 * hours. The range may wrap midnight (21:00-09:00). Equal start and end means
 * "no quiet hours".
 */
export function isQuietMinute(minutes: number, start: string, end: string): boolean {
  const from = minutesFromTime(start);
  const to = minutesFromTime(end);

  if (from === to) {
    return false;
  }

  return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
}

export const isQuietTime = (now: Date, settings: Settings) => {
  const { quietHoursStart, quietHoursEnd } = messagingTimes(settings);
  return isQuietMinute(utcToClinic(now).minutes, quietHoursStart, quietHoursEnd);
};

/**
 * The first instant at or after `now` when messages may go out: `now` itself
 * outside the quiet hours, otherwise the end of the current quiet period.
 */
export function nextSendableInstant(now: Date, settings: Settings): Date {
  const { quietHoursStart, quietHoursEnd } = messagingTimes(settings);
  const clinicNow = utcToClinic(now);

  if (!isQuietMinute(clinicNow.minutes, quietHoursStart, quietHoursEnd)) {
    return now;
  }

  // Quiet until quietHoursEnd: later today (after midnight) or tomorrow
  // (still before midnight).
  const endDate =
    clinicNow.minutes < minutesFromTime(quietHoursEnd)
      ? clinicNow.date
      : addDays(clinicNow.date, 1);
  return clinicToUtc(endDate, quietHoursEnd);
}
