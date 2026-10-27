import { workingHoursForDate } from "@/lib/availability/dayHours";
import { intervalsOverlap, minutesFromTime, slotToInterval } from "@/lib/availability/time";
import { cancelBooking } from "@/lib/bookings/cancelBooking";
import { deliveryOutcome, type GroupDeliveryStatus } from "@/lib/messaging/groupMessage";
import { bookingUrl } from "@/lib/links/publicLinks";
import { appRepository } from "@/lib/repositories/appRepository";
import { dispatchBookingSms } from "@/lib/sms/smsService";
import { nowInClinic } from "@/lib/time/clinicTime";
import type { AppData, Booking, DayOverride, MessageChannel, WorkingHours } from "@/types/domain";

/**
 * A day off or other hours on one date, set from the calendar. Bookings that
 * no longer fit are listed first; only after the doctor confirms them is the
 * change saved, those bookings cancelled and each client asked (in their own
 * channel, SMS as fallback) to choose a new time with the booking link.
 */

export const PAST_DATE = "Date is in the past";

export type DayPlanInput = {
  date: string;
  /** null: back to the weekly schedule for this date. */
  hours: Pick<DayOverride, "enabled" | "startTime" | "endTime" | "breaks" | "reason"> | null;
  /** Bookings the doctor saw in the list and agreed to move. */
  confirmedBookingIds: string[];
  /** Send each affected client the "please rebook" message (default true). */
  notify?: boolean;
};

export type AffectedBooking = Pick<
  Booking,
  "id" | "firstName" | "lastName" | "phone" | "date" | "startTime" | "endTime" | "status"
> & { services: Booking["servicesSnapshot"]; channel: MessageChannel };

export type MovedBookingResult = {
  bookingId: string;
  clientName: string;
  startTime: string;
  endTime: string;
  channel: MessageChannel;
  deliveredBy?: MessageChannel;
  status: GroupDeliveryStatus | "not_notified" | "not_cancelled";
  scheduledAt?: string;
  error?: string;
};

export type DayPlanResult =
  | { status: "needs_confirmation"; affected: AffectedBooking[] }
  | {
      status: "saved";
      override?: DayOverride;
      moved: MovedBookingResult[];
      /** Messages went out without the booking link (PUBLIC_SITE_URL is not set). */
      noBookingLink?: boolean;
    };

const activeStatuses = new Set<Booking["status"]>(["pending", "confirmed", "reschedule_requested"]);

/** True when the booking's time is not inside the day's working time any more. */
const doesNotFit = (booking: Booking, hours: WorkingHours | undefined) => {
  if (!hours?.enabled) {
    return true;
  }
  const visit = slotToInterval(booking);
  return (
    visit.start < minutesFromTime(hours.startTime) ||
    visit.end > minutesFromTime(hours.endTime) ||
    hours.breaks.some((breakTime) => intervalsOverlap(visit, slotToInterval(breakTime)))
  );
};

const nextOverrides = (data: AppData, input: DayPlanInput, now: string): DayOverride[] => {
  const others = data.dayOverrides.filter((item) => item.date !== input.date);
  if (!input.hours) {
    return others;
  }
  const reason = input.hours.reason?.trim();
  return [
    ...others,
    {
      date: input.date,
      enabled: input.hours.enabled,
      startTime: input.hours.startTime,
      endTime: input.hours.endTime,
      breaks: input.hours.enabled ? input.hours.breaks : [],
      ...(reason ? { reason } : {}),
      updatedAt: now
    }
  ].sort((a, b) => a.date.localeCompare(b.date));
};

/**
 * Active bookings of `date` that would not fit the new hours. On today, visits
 * that have already started are left alone (nothing to tell those clients).
 */
export function findAffectedBookings(data: AppData, input: Pick<DayPlanInput, "date" | "hours">, now = new Date()) {
  const hours = workingHoursForDate(
    { workingHours: data.workingHours, dayOverrides: nextOverrides(data, { ...input, confirmedBookingIds: [] }, "") },
    input.date
  );
  const clinicNow = nowInClinic(now);

  return data.bookings
    .filter(
      (booking) =>
        booking.date === input.date &&
        activeStatuses.has(booking.status) &&
        !(booking.date === clinicNow.date && minutesFromTime(booking.startTime) <= clinicNow.minutes) &&
        doesNotFit(booking, hours)
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

const channelOf = (booking: Booking, data: AppData): MessageChannel => {
  const client = booking.clientId ? data.clients.find((item) => item.id === booking.clientId) : undefined;
  return client?.preferredChannel ?? booking.preferredChannel ?? "sms";
};

const toAffected = (booking: Booking, data: AppData): AffectedBooking => ({
  id: booking.id,
  firstName: booking.firstName,
  lastName: booking.lastName,
  phone: booking.phone,
  date: booking.date,
  startTime: booking.startTime,
  endTime: booking.endTime,
  status: booking.status,
  services: booking.servicesSnapshot,
  channel: channelOf(booking, data)
});

export async function applyDayPlan(input: DayPlanInput, now = new Date()): Promise<DayPlanResult> {
  if (input.date < nowInClinic(now).date) {
    throw new Error(PAST_DATE);
  }

  const confirmed = new Set(input.confirmedBookingIds);
  let unconfirmed: AffectedBooking[] = [];
  let affected: Booking[] = [];
  let saved: DayOverride | undefined;

  // Checked and saved in one write: a booking made a second ago can't slip
  // through without being shown to the doctor first.
  await appRepository.updateData((current) => {
    const found = findAffectedBookings(current, input, now);
    if (found.some((booking) => !confirmed.has(booking.id))) {
      unconfirmed = found.map((booking) => toAffected(booking, current));
      return current;
    }
    affected = found;
    const overrides = nextOverrides(current, input, now.toISOString());
    saved = overrides.find((item) => item.date === input.date);
    return { ...current, dayOverrides: overrides };
  });

  if (unconfirmed.length) {
    return { status: "needs_confirmation", affected: unconfirmed };
  }

  const data = await appRepository.getData();
  const moved: MovedBookingResult[] = [];
  for (const booking of affected) {
    const base = {
      bookingId: booking.id,
      clientName: `${booking.firstName} ${booking.lastName}`.trim(),
      startTime: booking.startTime,
      endTime: booking.endTime,
      channel: channelOf(booking, data)
    };
    let cancelled: Booking;
    try {
      // The usual "cancelled" text is replaced by the "please rebook" one.
      ({ booking: cancelled } = await cancelBooking(booking.id, {
        notifyClient: false,
        patch: { scheduleChangeAt: now.toISOString() }
      }));
    } catch (error) {
      moved.push({ ...base, status: "not_cancelled", error: error instanceof Error ? error.message : String(error) });
      continue;
    }
    if (input.notify === false) {
      moved.push({ ...base, status: "not_notified" });
      continue;
    }
    const outcome = await dispatchBookingSms({ booking: cancelled, type: "booking_schedule_change" });
    if (!outcome.item) {
      moved.push({
        ...base,
        status: outcome.reason === "invalid_phone" ? "skipped_invalid_phone" : "failed",
        error: outcome.reason
      });
      continue;
    }
    const queue = (await appRepository.getData()).smsQueue;
    const item = queue.find((entry) => entry.id === outcome.item!.id) ?? outcome.item;
    moved.push({ ...base, ...deliveryOutcome(item, queue) });
  }

  const notified = moved.some((result) => !["not_cancelled", "not_notified"].includes(result.status));
  return { status: "saved", override: saved, moved, ...(notified && !bookingUrl() ? { noBookingLink: true } : {}) };
}
