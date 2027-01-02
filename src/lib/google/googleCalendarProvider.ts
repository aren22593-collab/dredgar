import { createHash, createSign } from "node:crypto";
import { bookingGoogleColor } from "@/lib/calendar/eventColors";
import type { Booking, Settings, TimeSlot } from "@/types/domain";
import { addDays } from "@/lib/availability/time";
import {
  clinicToUtc,
  getClinicTimeZone,
  toClinicRfc3339
} from "@/lib/time/clinicTime";
import { freeBusyToClinicSlots } from "./freeBusy";

type CalendarEventInput = Booking;

/** One event as the Google Calendar API returns it (the fields the sync reads). */
export type GoogleApiEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  updated?: string;
  transparency?: string;
  colorId?: string;
  /** The series of a repeating event. */
  recurringEventId?: string;
  eventType?: string;
  organizer?: { self?: boolean };
  /** Set by listEvents: the event is in the separate bookings calendar. */
  inBookingsCalendar?: boolean;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
};

export type GoogleCalendarProvider = {
  /** The Google calendar in use (none for the mock). */
  calendarId?: string;
  /** false for the mock (Google not configured): nothing is synced. */
  readonly configured: boolean;
  getBusyEvents(dateFrom: string, dateTo: string): Promise<TimeSlot[]>;
  /** Every event (recurring ones expanded) between the instants, all pages. */
  listEvents(timeMin: string, timeMax: string): Promise<GoogleApiEvent[]>;
  createCalendarEvent(booking: CalendarEventInput): Promise<string | undefined>;
  deleteCalendarEvent(eventId: string): Promise<void>;
  updateCalendarEvent(eventId: string, data: Partial<CalendarEventInput>): Promise<void>;
  /** Changes only the colour; nobody is notified. */
  setEventColor?(eventId: string, colorId: string, inBookingsCalendar?: boolean): Promise<void>;
  /** Changes only the title; nobody is notified. */
  setEventTitle?(eventId: string, title: string, inBookingsCalendar?: boolean): Promise<void>;
  /** Changes one of the doctor's own events in the main calendar (a repeating one: only this occurrence). */
  updatePersonalEvent?(eventId: string, patch: PersonalEventPatch): Promise<void>;
  /** Deletes one of the doctor's own events in the main calendar (a repeating one: only this occurrence). */
  deletePersonalEvent?(eventId: string): Promise<void>;
  /** Moves a booking's event from the main calendar to the bookings calendar (undefined when there is only one). */
  moveToBookingsCalendar?(eventId: string): Promise<void>;
};

/** What the admin may change in one of the doctor's own Google events. */
export type PersonalEventPatch = {
  summary: string;
  date: string;
  allDay: boolean;
  /** HH:MM, only for timed events; endTime may be "24:00". */
  startTime?: string;
  endTime?: string;
};

/** Google's start / end for a patch, in the clinic's time zone. */
export function personalEventTimes(patch: PersonalEventPatch, timeZone: string) {
  if (patch.allDay) {
    return { start: { date: patch.date }, end: { date: addDays(patch.date, 1) } };
  }
  const at = (time: string) =>
    time === "24:00" ? `${addDays(patch.date, 1)}T00:00:00` : `${patch.date}T${time}:00`;
  return {
    start: { dateTime: at(patch.startTime ?? "00:00"), timeZone },
    end: { dateTime: at(patch.endTime ?? "24:00"), timeZone }
  };
}

const calendarScope = "https://www.googleapis.com/auth/calendar";

/** Private property on every event the app creates: the sync never imports these back. */
export const BOOKING_EVENT_PROPERTY = "edgarBookingId";

/**
 * Event id the app gives a booking's event. Google accepts client ids made of
 * a-v and 0-9; a fixed id per booking makes a retried "create" answer 409
 * instead of making a duplicate.
 */
export const bookingEventId = (bookingId: string) =>
  `edgar${createHash("sha1").update(bookingId).digest("hex")}`;

/** Ids the mock provider hands out; they never existed in Google. */
export const isMockEventId = (eventId: string | undefined) => Boolean(eventId?.startsWith("mock_google_"));
const calendarBaseUrl = "https://www.googleapis.com/calendar/v3";
/** A Google request that hangs is given up after this long (default would be minutes). */
const GOOGLE_TIMEOUT_MS = 15_000;

const base64Url = (input: string | Buffer) =>
  Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

const getGoogleConfig = (settings: Settings) => ({
  enabled:
    process.env.GOOGLE_CALENDAR_ENABLED === "true" ||
    settings.googleCalendarEnabled,
  calendarId:
    process.env.GOOGLE_CALENDAR_ID || settings.googleCalendarId || "",
  clientEmail: process.env.GOOGLE_CLIENT_EMAIL || "",
  privateKey: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n")
});

async function getAccessToken(clientEmail: string, privateKey: string) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: calendarScope,
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now
    })
  );
  const unsignedToken = `${header}.${payload}`;
  const signature = createSign("RSA-SHA256")
    .update(unsignedToken)
    .sign(privateKey);
  const assertion = `${unsignedToken}.${base64Url(signature)}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });

  if (!response.ok) {
    throw new Error(`Google auth failed: ${await response.text()}`);
  }

  const data = (await response.json()) as { access_token: string };
  return data.access_token;
}

// Booking times are clinic wall-clock times; the offset comes from
// CLINIC_TIMEZONE instead of a hard-coded +04:00.
const toDateTime = (date: string, time: string) => toClinicRfc3339(date, time);

function getServiceList(booking: CalendarEventInput) {
  return booking.servicesSnapshot
    .map(
      (service) =>
        `- ${service.name.hy} / ${service.name.ru} (${service.durationMinutes} min, ${service.price} AMD)`
    )
    .join("\n");
}

/** Only the client's name: every event in Google is a confirmed booking anyway. */
export const bookingEventTitle = (booking: Pick<Booking, "firstName" | "lastName">) =>
  `${booking.firstName} ${booking.lastName}`.trim();

function calendarEventBody(booking: CalendarEventInput) {
  const timeZone = getClinicTimeZone();

  return {
    summary: bookingEventTitle(booking),
    colorId: bookingGoogleColor(booking),
    extendedProperties: { private: { [BOOKING_EVENT_PROPERTY]: booking.id } },
    description: [
      `Հաճախորդ: ${booking.firstName} ${booking.lastName}`,
      `Հեռախոս: ${booking.phone}`,
      "Պրոցեդուրաներ:",
      getServiceList(booking),
      `Ընդհանուր տևողություն: ${booking.totalDurationMinutes} min`,
      `Ընդհանուր արժեք: ${booking.totalPrice} AMD`,
      `Մեկնաբանություն: ${booking.comment || "Չկա"}`
    ].join("\n"),
    start: {
      dateTime: toDateTime(booking.date, booking.startTime),
      timeZone
    },
    end: {
      dateTime: toDateTime(booking.date, booking.endTime),
      timeZone
    }
  };
}

function isFullCalendarEventInput(
  data: Partial<CalendarEventInput>
): data is CalendarEventInput {
  return Boolean(
    data.id &&
      data.firstName &&
      data.lastName &&
      data.phone &&
      data.date &&
      data.startTime &&
      data.endTime &&
      data.servicesSnapshot &&
      typeof data.totalDurationMinutes === "number" &&
      typeof data.totalPrice === "number"
  );
}

function createMockGoogleCalendarProvider(): GoogleCalendarProvider {
  return {
    configured: false,
    async getBusyEvents() {
      return [];
    },
    async listEvents() {
      return [];
    },
    async createCalendarEvent(booking) {
      const eventId = `mock_google_${booking.id}`;
      console.info("[MockGoogleCalendarProvider] createCalendarEvent", eventId);
      return eventId;
    },
    async deleteCalendarEvent(eventId) {
      console.info("[MockGoogleCalendarProvider] deleteCalendarEvent", eventId);
    },
    async updateCalendarEvent(eventId, data) {
      console.info("[MockGoogleCalendarProvider] updateCalendarEvent", eventId, data);
    }
  };
}

function createGoogleCalendarProvider(settings: Settings): GoogleCalendarProvider {
  const config = getGoogleConfig(settings);

  if (!config.enabled || !config.calendarId || !config.clientEmail || !config.privateKey) {
    return createMockGoogleCalendarProvider();
  }

  const authFetch = async (url: string, init: RequestInit = {}) => {
    const accessToken = await getAccessToken(config.clientEmail, config.privateKey);
    return fetch(url, {
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...(init.headers ?? {})
      }
    });
  };

  const eventsUrlOf = (calendarId: string) => `${calendarBaseUrl}/calendars/${encodeURIComponent(calendarId)}/events`;
  const mainUrl = eventsUrlOf(config.calendarId);
  const separate = settings.googleBookingsCalendarId?.trim();
  const bookingsCalendarId = separate && separate !== config.calendarId ? separate : undefined;
  // Bookings' own events; the same calendar unless a separate one is set.
  const eventsUrl = bookingsCalendarId ? eventsUrlOf(bookingsCalendarId) : mainUrl;

  return {
    configured: true,
    calendarId: config.calendarId,

    async listEvents(timeMin, timeMax) {
      const events: GoogleApiEvent[] = [];
      for (const url of bookingsCalendarId ? [mainUrl, eventsUrl] : [mainUrl]) {
        let pageToken: string | undefined;
        // A hard stop on pages: a calendar of ~25 000 events in the window is not real.
        for (let page = 0; page < 10; page += 1) {
          const params = new URLSearchParams({
            timeMin,
            timeMax,
            singleEvents: "true",
            showDeleted: "false",
            maxResults: "2500"
          });
          if (pageToken) {
            params.set("pageToken", pageToken);
          }
          const response = await authFetch(`${url}?${params}`);
          if (!response.ok) {
            throw new Error(`Google list events failed: ${response.status} ${await response.text()}`);
          }
          const data = (await response.json()) as { items?: GoogleApiEvent[]; nextPageToken?: string };
          events.push(
            ...(data.items ?? []).map((item) =>
              bookingsCalendarId && url === eventsUrl ? { ...item, inBookingsCalendar: true } : item
            )
          );
          pageToken = data.nextPageToken;
          if (!pageToken) {
            break;
          }
        }
      }
      return events;
    },

    async getBusyEvents(dateFrom, dateTo) {
      const response = await authFetch(`${calendarBaseUrl}/freeBusy`, {
        method: "POST",
        body: JSON.stringify({
          // Whole clinic days [dateFrom 00:00, dateTo+1 00:00) as UTC instants.
          timeMin: clinicToUtc(dateFrom, "00:00").toISOString(),
          timeMax: clinicToUtc(addDays(dateTo, 1), "00:00").toISOString(),
          timeZone: getClinicTimeZone(),
          items: [config.calendarId, ...(bookingsCalendarId ? [bookingsCalendarId] : [])].map((id) => ({ id }))
        })
      });

      if (!response.ok) {
        throw new Error(`Google freeBusy failed: ${await response.text()}`);
      }

      const data = (await response.json()) as {
        calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }>;
      };
      // freeBusy answers in UTC regardless of the requested timeZone; convert
      // to clinic wall-clock time and split events that cross midnight.
      return freeBusyToClinicSlots(
        [config.calendarId, bookingsCalendarId].flatMap((id) => (id && data.calendars?.[id]?.busy) || [])
      );
    },

    async createCalendarEvent(booking) {
      const id = bookingEventId(booking.id);
      const response = await authFetch(eventsUrl, {
        method: "POST",
        body: JSON.stringify({ id, ...calendarEventBody(booking) })
      });

      // 409: this booking's event was created before (a retry). If the doctor
      // has deleted it since, it is not brought back.
      if (response.status === 409) {
        const existing = await authFetch(`${eventsUrl}/${encodeURIComponent(id)}`);
        if (existing.ok && ((await existing.json()) as GoogleApiEvent).status !== "cancelled") {
          return id;
        }
        return undefined;
      }

      if (!response.ok) {
        throw new Error(`Google create event failed: ${await response.text()}`);
      }

      const data = (await response.json()) as { id?: string };
      return data.id;
    },

    async deleteCalendarEvent(eventId) {
      const response = await authFetch(
        `${eventsUrl}/${encodeURIComponent(eventId)}`,
        { method: "DELETE" }
      );

      if (!response.ok && response.status !== 410 && response.status !== 404) {
        throw new Error(`Google delete event failed: ${await response.text()}`);
      }
    },

    ...(bookingsCalendarId
      ? {
          async moveToBookingsCalendar(eventId: string) {
            const params = new URLSearchParams({ destination: bookingsCalendarId, sendUpdates: "none" });
            const response = await authFetch(`${mainUrl}/${encodeURIComponent(eventId)}/move?${params}`, { method: "POST" });
            if (!response.ok) {
              throw new Error(`Google move event failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
            }
          }
        }
      : {}),

    async updatePersonalEvent(eventId, patch) {
      const response = await authFetch(`${mainUrl}/${encodeURIComponent(eventId)}?sendUpdates=none`, {
        method: "PATCH",
        body: JSON.stringify({ summary: patch.summary, ...personalEventTimes(patch, getClinicTimeZone()) })
      });
      if (!response.ok) {
        throw new Error(`Google update personal event failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
      }
    },

    async deletePersonalEvent(eventId) {
      const response = await authFetch(`${mainUrl}/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: "DELETE" });
      if (!response.ok && response.status !== 410 && response.status !== 404) {
        throw new Error(`Google delete personal event failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
      }
    },

    async setEventTitle(eventId, title, inBookingsCalendar) {
      const response = await authFetch(
        `${inBookingsCalendar ? eventsUrl : mainUrl}/${encodeURIComponent(eventId)}?sendUpdates=none`,
        { method: "PATCH", body: JSON.stringify({ summary: title }) }
      );
      if (!response.ok) {
        throw new Error(`Google event title failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
      }
    },

    async setEventColor(eventId, colorId, inBookingsCalendar) {
      const response = await authFetch(`${inBookingsCalendar ? eventsUrl : mainUrl}/${encodeURIComponent(eventId)}?sendUpdates=none`, {
        method: "PATCH",
        body: JSON.stringify({ colorId })
      });
      if (!response.ok) {
        throw new Error(`Google event colour failed: ${response.status}`);
      }
    },

    async updateCalendarEvent(eventId, data) {
      const response = await authFetch(
        `${eventsUrl}/${encodeURIComponent(eventId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(
            isFullCalendarEventInput(data) ? calendarEventBody(data) : data
          )
        }
      );

      if (!response.ok) {
        throw new Error(`Google update event failed: ${await response.text()}`);
      }
    }
  };
}

export const getGoogleCalendarProvider = (settings: Settings) =>
  createGoogleCalendarProvider(settings);
