import { addDays } from "@/lib/availability/time";
import { appRepository } from "@/lib/repositories/appRepository";
import { clinicToUtc, clinicToday } from "@/lib/time/clinicTime";
import type { AppData, Booking, GoogleCalendarEvent, TimeSlot } from "@/types/domain";
import { isShownInCalendar } from "@/lib/bookings/bookingStatus";
import { bookingGoogleColor, personalEventColor } from "@/lib/calendar/eventColors";
import { busyIntervalToClinicSlots } from "./freeBusy";
import {
  BOOKING_EVENT_PROPERTY,
  bookingEventTitle,
  getGoogleCalendarProvider,
  isMockEventId,
  type GoogleApiEvent
} from "./googleCalendarProvider";

/**
 * Two-way Google Calendar sync without duplicates or loops:
 *
 *  - app -> Google: confirmed bookings get an event (confirmBooking), moved
 *    and edited bookings update it, cancelled ones delete it. Each such event
 *    has a fixed id per booking and the private property edgarBookingId.
 *  - Google -> app: every few minutes the doctor's events in a window around
 *    today are read and mirrored into data.googleEvents (replaced as a whole,
 *    so changes and deletions in Google show up). Events with the
 *    edgarBookingId property, or the id of a booking's event, are the app's
 *    own and are never imported, so nothing goes round in circles.
 *  - A confirmed booking whose event could not be created (Google was down)
 *    gets it on a later run. If the doctor deleted a booking's event in
 *    Google, the booking keeps its time and the event is not re-created.
 *  - Moved to another calendar: upcoming bookings forget their events in the
 *    old one and get events in the new one. Without this their events would
 *    look deleted by the doctor and never be created.
 */

/** Days before today that are still mirrored (recent past stays visible in the calendar). */
const PAST_DAYS = 7;
/** Days after today: at least this many, or the booking horizon if longer. */
const MIN_FUTURE_DAYS = 90;
/** Booking events re-created per run at most (a long Google outage must not flood it). */
const REPAIR_LIMIT = 20;
/** Booking events moved to the separate calendar per run at most. */
const MOVE_LIMIT = 40;
/** Titles written by earlier versions: "Confirmed - Name". */
const OLD_TITLE = /^Confirmed - /;
/** Events of cancelled / deleted bookings removed per run at most. */
const DELETE_LIMIT = 20;
/** Events renamed per run at most. */
const RENAME_LIMIT = 20;
/** Events coloured per run at most. */
const COLOR_LIMIT = 20;
/** A booking confirmed this recently may still be creating its own event. */
const REPAIR_GRACE_MS = 5 * 60 * 1000;
const activeStatuses = new Set<Booking["status"]>(["pending", "confirmed", "reschedule_requested"]);

export const syncWindow = (today: string, bookingHorizonDays: number) => {
  const fromDate = addDays(today, -PAST_DAYS);
  const toDate = addDays(today, Math.max(MIN_FUTURE_DAYS, bookingHorizonDays + 1));
  return { fromDate, toDate };
};

/** Clinic wall-clock pieces of a Google event, one per day ("" times for unknown shapes). */
export function eventSlots(event: GoogleApiEvent): TimeSlot[] {
  if (event.start?.dateTime && event.end?.dateTime) {
    return busyIntervalToClinicSlots(event.start.dateTime, event.end.dateTime);
  }
  // All-day: end.date is exclusive.
  if (event.start?.date && event.end?.date) {
    const slots: TimeSlot[] = [];
    for (let date = event.start.date; date < event.end.date && slots.length < 366; date = addDays(date, 1)) {
      slots.push({ date, startTime: "00:00", endTime: "24:00" });
    }
    return slots;
  }
  return [];
}

export const isOwnEvent = (event: GoogleApiEvent, ownEventIds: Set<string>) =>
  Boolean(event.extendedProperties?.private?.[BOOKING_EVENT_PROPERTY]) || ownEventIds.has(event.id);

/** The doctor's events (not the app's own, not cancelled) as stored in data.googleEvents. */
export function mirrorEvents(events: GoogleApiEvent[], ownEventIds: Set<string>): GoogleCalendarEvent[] {
  return events
    .filter((event) => event.id && event.status !== "cancelled" && !isOwnEvent(event, ownEventIds))
    .map((event) => {
      const allDay = Boolean(event.start?.date && !event.start?.dateTime);
      return {
        id: event.id,
        summary: (event.summary ?? "").trim().slice(0, 300),
        description: event.description?.trim().slice(0, 2000) || undefined,
        allDay,
        // Google: "transparent" = shown as free. All-day events are free unless marked busy.
        busy: event.transparency !== "transparent",
        slots: eventSlots(event),
        htmlLink: event.htmlLink?.startsWith("https://") ? event.htmlLink : undefined,
        updated: event.updated,
        ...(event.recurringEventId ? { recurring: true } : {})
      };
    })
    .filter((event) => event.slots.length > 0);
}

/**
 * Bookings whose Google event is gone: it was in the window, it is not in
 * the listing, and the booking did not change after the listing started (a
 * booking confirmed meanwhile has an event the listing could not see yet).
 */
export function bookingsWithRemovedEvents(
  bookings: Booking[],
  listedIds: Set<string>,
  window: { fromDate: string; toDate: string },
  listingStartedAt: string
) {
  return bookings.filter(
    (booking) =>
      activeStatuses.has(booking.status) &&
      booking.googleCalendarEventId &&
      !isMockEventId(booking.googleCalendarEventId) &&
      !listedIds.has(booking.googleCalendarEventId) &&
      booking.date >= window.fromDate &&
      booking.date < window.toDate &&
      booking.updatedAt < listingStartedAt
  );
}

/** Confirmed upcoming bookings that should have an event and do not (yet). */
export function bookingsNeedingEvents(bookings: Booking[], today: string, now: Date) {
  return bookings.filter(
    (booking) =>
      booking.status === "confirmed" &&
      booking.date >= today &&
      (!booking.googleCalendarEventId || isMockEventId(booking.googleCalendarEventId)) &&
      !booking.googleEventRemovedAt &&
      now.getTime() - new Date(booking.confirmedAt ?? booking.updatedAt).getTime() > REPAIR_GRACE_MS
  );
}

/**
 * Events that still have the calendar's default colour and the colour they
 * should get. A colour chosen by hand is never changed; a repeating event is
 * coloured once, as a series; invitations from others are left alone.
 */
export function eventsNeedingColor(
  events: GoogleApiEvent[],
  bookings: Booking[]
): Array<{ id: string; colorId: string; inBookingsCalendar?: boolean }> {
  const bookingByEvent = new Map(
    bookings.flatMap((booking) => (booking.googleCalendarEventId ? [[booking.googleCalendarEventId, booking] as const] : []))
  );
  const colors = new Map<string, { colorId: string; inBookingsCalendar?: boolean }>();
  for (const event of events) {
    if (!event.id || event.colorId || event.status === "cancelled") continue;
    const booking = bookingByEvent.get(event.id);
    if (booking) {
      colors.set(event.id, { colorId: bookingGoogleColor(booking), ...(event.inBookingsCalendar ? { inBookingsCalendar: true } : {}) });
    } else if (
      !event.extendedProperties?.private?.[BOOKING_EVENT_PROPERTY] &&
      event.organizer?.self !== false &&
      (event.eventType ?? "default") === "default"
    ) {
      colors.set(event.recurringEventId ?? event.id, {
        colorId: personalEventColor(event.summary ?? "").googleColor,
        ...(event.inBookingsCalendar ? { inBookingsCalendar: true } : {})
      });
    }
  }
  return [...colors].map(([id, color]) => ({ id, ...color }));
}

/** Busy time from the mirrored events, for availability. */
export const storedGoogleBusy = (data: Pick<AppData, "googleEvents">): TimeSlot[] =>
  (data.googleEvents ?? []).filter((event) => event.busy).flatMap((event) => event.slots);

export type GoogleSyncResult =
  | { status: "disabled" }
  | { status: "ok"; events: number; removedBookingEvents: number; createdBookingEvents: number }
  | { status: "failed"; error: string };

const recordSync = (patch: NonNullable<AppData["schedulerState"]["googleSync"]>) =>
  appRepository.updateData((data) => ({
    ...data,
    schedulerState: {
      ...data.schedulerState,
      googleSync: { ...data.schedulerState.googleSync, ...patch }
    }
  }));

export async function syncGoogleCalendar(now: Date = new Date()): Promise<GoogleSyncResult> {
  const data = await appRepository.getData();
  const provider = getGoogleCalendarProvider(data.settings);
  if (!provider.configured) {
    return { status: "disabled" };
  }

  const today = clinicToday(now);
  const window = syncWindow(today, data.settings.bookingHorizonDays ?? 7);
  const listingStartedAt = new Date().toISOString();

  let events: GoogleApiEvent[];
  try {
    events = await provider.listEvents(
      clinicToUtc(window.fromDate, "00:00").toISOString(),
      clinicToUtc(window.toDate, "00:00").toISOString()
    );
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Unknown error";
    await recordSync({ lastErrorAt: new Date().toISOString(), lastError: message });
    return { status: "failed", error: message };
  }

  const listedIds = new Set(events.filter((event) => event.status !== "cancelled").map((event) => event.id));
  let mirrored = 0;
  let removed = 0;

  await appRepository.updateData((stored) => {
    const syncedId = stored.schedulerState.googleSync?.calendarId;
    const movedCalendar = Boolean(syncedId && provider.calendarId && syncedId !== provider.calendarId);
    const current = movedCalendar
      ? {
          ...stored,
          bookings: stored.bookings.map((booking) =>
            booking.date >= today && activeStatuses.has(booking.status)
              ? { ...booking, googleCalendarEventId: undefined, googleEventRemovedAt: undefined }
              : booking
          )
        }
      : stored;
    const ownEventIds = new Set(
      current.bookings.map((booking) => booking.googleCalendarEventId).filter((id): id is string => Boolean(id))
    );
    const googleEvents = mirrorEvents(events, ownEventIds);
    const gone = new Set(
      movedCalendar
        ? []
        : bookingsWithRemovedEvents(current.bookings, listedIds, window, listingStartedAt).map((booking) => booking.id)
    );
    mirrored = googleEvents.length;
    removed = gone.size;
    const stamp = new Date().toISOString();

    return {
      ...current,
      googleEvents,
      bookings: current.bookings.map((booking) =>
        gone.has(booking.id)
          ? { ...booking, googleCalendarEventId: undefined, googleEventRemovedAt: stamp }
          : booking
      ),
      schedulerState: {
        ...current.schedulerState,
        googleSync: { ...current.schedulerState.googleSync, lastSyncAt: stamp, eventCount: googleEvents.length, calendarId: provider.calendarId ?? syncedId }
      }
    };
  });

  // Bookings whose event is missing (Google was unreachable when confirmed).
  let created = 0;
  const fresh = await appRepository.getData();
  for (const booking of bookingsNeedingEvents(fresh.bookings, today, now).slice(0, REPAIR_LIMIT)) {
    try {
      const eventId = await provider.createCalendarEvent(booking);
      let cancelled = false;
      let moved: Booking | undefined;
      await appRepository.updateData((current) => ({
        ...current,
        bookings: current.bookings.map((item) => {
          if (item.id !== booking.id) {
            return item;
          }
          // Cancelled during the Google call: this event must go.
          if (item.status !== "confirmed") {
            cancelled = true;
            return item;
          }
          // Something else gave it an event meanwhile.
          if (item.googleCalendarEventId && !isMockEventId(item.googleCalendarEventId)) {
            return item;
          }
          if (!eventId) {
            // The fixed id exists but was deleted by the doctor: leave it deleted.
            return { ...item, googleCalendarEventId: undefined, googleEventRemovedAt: new Date().toISOString() };
          }
          // Moved during the Google call: the event keeps its (fixed) id and
          // gets the new time below; a deleted fixed id could not be created again.
          if (item.date !== booking.date || item.startTime !== booking.startTime || item.endTime !== booking.endTime) {
            moved = item;
          }
          // updatedAt: a sync that listed events before this one must not
          // take the new event for one the doctor deleted.
          return { ...item, googleCalendarEventId: eventId, updatedAt: new Date().toISOString() };
        })
      }));
      if (cancelled && eventId) {
        await provider.deleteCalendarEvent(eventId);
        continue;
      }
      if (moved && eventId) {
        await provider.updateCalendarEvent(eventId, moved);
      }
      created += eventId ? 1 : 0;
    } catch (error) {
      console.warn("[googleSync] could not create a booking event", {
        bookingId: booking.id,
        error: error instanceof Error ? error.message : "Unknown error"
      });
      break;
    }
  }

  // Cancelled, "did not come" and deleted bookings leave Google too (also when deleting failed at the time).
  const out = new Set(
    fresh.bookings
      .filter((booking) => booking.googleCalendarEventId && !isShownInCalendar(booking))
      .map((booking) => booking.googleCalendarEventId)
  );
  for (const event of events.filter((item) => item.status !== "cancelled" && out.has(item.id)).slice(0, DELETE_LIMIT)) {
    try {
      await provider.deleteCalendarEvent(event.id);
      event.status = "cancelled";
    } catch (error) {
      console.warn("[googleSync] could not delete an event", error instanceof Error ? error.message : "Unknown error");
      break;
    }
  }

  // A separate calendar for bookings was chosen: their events still in the main one go there (same ids).
  if (provider.moveToBookingsCalendar) {
    const own = new Set(fresh.bookings.map((booking) => booking.googleCalendarEventId));
    const toMove = events.filter((event) => !event.inBookingsCalendar && event.status !== "cancelled" && own.has(event.id));
    for (const event of toMove.slice(0, MOVE_LIMIT)) {
      try {
        await provider.moveToBookingsCalendar(event.id);
        event.inBookingsCalendar = true;
      } catch (error) {
        console.warn("[googleSync] could not move an event", error instanceof Error ? error.message : "Unknown error");
        break;
      }
    }
  }

  if (provider.setEventTitle) {
    const byEvent = new Map(fresh.bookings.map((booking) => [booking.googleCalendarEventId, booking]));
    const toRename = events.filter(
      (event) => event.status !== "cancelled" && OLD_TITLE.test(event.summary ?? "") && byEvent.has(event.id)
    );
    for (const event of toRename.slice(0, RENAME_LIMIT)) {
      try {
        await provider.setEventTitle(event.id, bookingEventTitle(byEvent.get(event.id)!), event.inBookingsCalendar);
      } catch (error) {
        console.warn("[googleSync] could not rename an event", error instanceof Error ? error.message : "Unknown error");
        break;
      }
    }
  }

  if (provider.setEventColor) {
    for (const { id, colorId, inBookingsCalendar } of eventsNeedingColor(events, fresh.bookings).slice(0, COLOR_LIMIT)) {
      try {
        await provider.setEventColor(id, colorId, inBookingsCalendar);
      } catch (error) {
        // Only a colour: never a reason to fail the sync.
        console.warn("[googleSync] could not colour an event", error instanceof Error ? error.message : "Unknown error");
        break;
      }
    }
  }

  return { status: "ok", events: mirrored, removedBookingEvents: removed, createdBookingEvents: created };
}

type SyncGlobal = typeof globalThis & {
  __edgarGoogleSync?: { lastRunAt: number; running: boolean; current?: Promise<GoogleSyncResult> };
};

const syncState = () => {
  const holder = globalThis as SyncGlobal;
  holder.__edgarGoogleSync ??= { lastRunAt: 0, running: false };
  return holder.__edgarGoogleSync;
};

/**
 * One sync at a time (scheduler and "Sync now" together); null while another
 * runs, unless `waitForRunning`: then the running sync's result is the answer.
 */
export async function syncGoogleCalendarExclusive(
  now: Date = new Date(),
  { waitForRunning = false }: { waitForRunning?: boolean } = {}
): Promise<GoogleSyncResult | null> {
  const state = syncState();
  if (state.running) {
    return waitForRunning && state.current ? state.current : null;
  }
  state.running = true;
  state.lastRunAt = now.getTime();
  const current = syncGoogleCalendar(now);
  state.current = current;
  try {
    return await current;
  } finally {
    state.running = false;
    state.current = undefined;
  }
}

/** Scheduler step: at most every `intervalMs` (default 2 minutes), never overlapping. */
export async function syncGoogleCalendarThrottled(now: Date = new Date(), intervalMs = 2 * 60 * 1000) {
  if (now.getTime() - syncState().lastRunAt < intervalMs) {
    return "skipped";
  }
  return (await syncGoogleCalendarExclusive(now))?.status ?? "skipped";
}
