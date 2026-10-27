import { addDays } from "@/lib/availability/time";
import { clinicToUtc } from "@/lib/time/clinicTime";
import type { Booking, Settings } from "@/types/domain";
import { messagingTimes } from "./quietHours";

/** No reminder when the visit starts sooner than this: it would only annoy. */
export const MIN_REMINDER_LEAD_MS = 2 * 60 * 60 * 1000;

/** The visit a reminder is for; changes when the booking is moved. */
export const reminderSlotKey = (booking: Pick<Booking, "date" | "startTime">) =>
  `${booking.date} ${booking.startTime}`;

/** When the reminder for this visit is due (clinic reminder time, N days before). */
export function reminderInstant(booking: Pick<Booking, "date">, settings: Settings): Date {
  const { reminderTime, reminderDaysBefore } = messagingTimes(settings);
  return clinicToUtc(addDays(booking.date, -reminderDaysBefore), reminderTime);
}

/**
 * Whether the scheduler should create the reminder for this booking now.
 * Reminders are created when they are due (not when the booking is
 * confirmed), so a changed reminder time or a moved visit is always honoured.
 * No reminder for: other statuses, a visit that already has one, a booking
 * made after the reminder moment (the client has just booked), or a visit
 * starting in less than two hours.
 */
export function isReminderDue(booking: Booking, now: Date, settings: Settings): boolean {
  if (settings.smsReminderEnabled === false || booking.status !== "confirmed") {
    return false;
  }

  if (booking.reminder?.slot === reminderSlotKey(booking)) {
    return false;
  }

  let dueAt: Date;
  let visitAt: Date;
  try {
    dueAt = reminderInstant(booking, settings);
    visitAt = clinicToUtc(booking.date, booking.startTime);
  } catch {
    return false;
  }

  if (now.getTime() < dueAt.getTime()) {
    return false;
  }

  if (visitAt.getTime() - now.getTime() < MIN_REMINDER_LEAD_MS) {
    return false;
  }

  const createdAt = Date.parse(booking.createdAt);
  return Number.isNaN(createdAt) || createdAt <= dueAt.getTime();
}
