import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import { computeAvailability } from "@/lib/availability/getAvailability";
import type { Booking } from "@/types/domain";
import type { GoogleApiEvent, GoogleCalendarProvider } from "./googleCalendarProvider";

const fake = {
  events: [] as GoogleApiEvent[],
  created: [] as string[],
  createResult: undefined as string | undefined,
  deleted: [] as string[],
  updated: [] as Array<{ eventId: string; startTime?: string }>,
  onCreate: undefined as ((bookingId: string) => Promise<void>) | undefined,
  failList: false,
  calendarId: undefined as string | undefined,
  moved: undefined as string[] | undefined,
  titles: [] as Array<[string, string]>
};

vi.mock("./googleCalendarProvider", async (importOriginal) => {
  const original = await importOriginal<typeof import("./googleCalendarProvider")>();
  const provider: GoogleCalendarProvider = {
    configured: true,
    get calendarId() {
      return fake.calendarId;
    },
    get moveToBookingsCalendar() {
      const moved = fake.moved;
      return moved ? async (id: string) => void moved.push(id) : undefined;
    },
    async setEventTitle(id: string, title: string) {
      fake.titles.push([id, title]);
    },
    async getBusyEvents() {
      return [];
    },
    async listEvents() {
      if (fake.failList) {
        throw new Error("Google list events failed: 500");
      }
      return fake.events;
    },
    async createCalendarEvent(booking) {
      fake.created.push(booking.id);
      await fake.onCreate?.(booking.id);
      return fake.createResult ?? original.bookingEventId(booking.id);
    },
    async deleteCalendarEvent(eventId) {
      fake.deleted.push(eventId);
    },
    async updateCalendarEvent(eventId, data) {
      fake.updated.push({ eventId, startTime: data.startTime });
    }
  };
  return { ...original, getGoogleCalendarProvider: () => provider };
});

const { bookingEventId, BOOKING_EVENT_PROPERTY } = await import("./googleCalendarProvider");
const {
  bookingsNeedingEvents,
  bookingsWithRemovedEvents,
  eventSlots,
  eventsNeedingColor,
  mirrorEvents,
  syncGoogleCalendar,
  syncWindow
} = await import("./calendarSync");

const NOW = new Date("2026-10-26T08:00:00Z"); // 12:00 in Yerevan
const OLD = "2026-10-20T08:00:00.000Z";

const booking = (id: string, patch: Partial<Booking> = {}): Booking => ({
  id,
  firstName: "Anna",
  lastName: "K",
  phone: "+37477000001",
  selectedServiceIds: [],
  servicesSnapshot: [],
  totalDurationMinutes: 60,
  totalPrice: 0,
  date: "2026-10-28",
  startTime: "11:00",
  endTime: "12:00",
  status: "confirmed",
  createdAt: OLD,
  updatedAt: OLD,
  confirmedAt: OLD,
  ...patch
});

const doctorEvent = (id: string, patch: Partial<GoogleApiEvent> = {}): GoogleApiEvent => ({
  id,
  status: "confirmed",
  summary: `Event ${id}`,
  start: { dateTime: "2026-10-28T14:00:00+04:00" },
  end: { dateTime: "2026-10-28T15:30:00+04:00" },
  ...patch
});

describe("Google events -> app (pure)", () => {
  it("splits timed and all-day events into clinic-day pieces", () => {
    expect(eventSlots(doctorEvent("a"))).toEqual([{ date: "2026-10-28", startTime: "14:00", endTime: "15:30" }]);
    expect(eventSlots({ id: "b", start: { date: "2026-10-28" }, end: { date: "2026-10-30" } })).toEqual([
      { date: "2026-10-28", startTime: "00:00", endTime: "24:00" },
      { date: "2026-10-29", startTime: "00:00", endTime: "24:00" }
    ]);
  });

  it("never imports the app's own events (by property or by a booking's event id)", () => {
    const own = doctorEvent("x", { extendedProperties: { private: { [BOOKING_EVENT_PROPERTY]: "booking_1" } } });
    const legacyOwn = doctorEvent("legacy");
    const mine = doctorEvent("doctor", { transparency: "transparent" });
    const mirrored = mirrorEvents([own, legacyOwn, mine, doctorEvent("gone", { status: "cancelled" })], new Set(["legacy"]));
    expect(mirrored.map((event) => event.id)).toEqual(["doctor"]);
    expect(mirrored[0].busy).toBe(false);
  });

  it("finds booking events the doctor deleted, but not ones created during the listing", () => {
    const window = syncWindow("2026-10-26", 30);
    const listingStartedAt = "2026-10-26T08:00:00.000Z";
    const bookings = [
      booking("kept", { googleCalendarEventId: "e1" }),
      booking("deleted", { googleCalendarEventId: "e2" }),
      booking("justConfirmed", { googleCalendarEventId: "e3", updatedAt: "2026-10-26T08:00:01.000Z" }),
      booking("mock", { googleCalendarEventId: "mock_google_x" }),
      booking("cancelled", { googleCalendarEventId: "e4", status: "cancelled" })
    ];
    expect(
      bookingsWithRemovedEvents(bookings, new Set(["e1"]), window, listingStartedAt).map((item) => item.id)
    ).toEqual(["deleted"]);
  });

  it("re-creates only missing events of confirmed upcoming bookings, after a grace period", () => {
    const bookings = [
      booking("missing"),
      booking("mock", { googleCalendarEventId: "mock_google_1" }),
      booking("has", { googleCalendarEventId: "e1" }),
      booking("removedByDoctor", { googleEventRemovedAt: OLD }),
      booking("pending", { status: "pending" }),
      booking("past", { date: "2026-10-20" }),
      booking("fresh", { confirmedAt: "2026-10-26T07:58:00.000Z" })
    ];
    expect(bookingsNeedingEvents(bookings, "2026-10-26", NOW).map((item) => item.id)).toEqual(["missing", "mock"]);
  });
});

describe("syncGoogleCalendar", () => {
  beforeEach(async () => {
    fake.events = [];
    fake.created = [];
    fake.createResult = undefined;
    fake.deleted = [];
    fake.updated = [];
    fake.onCreate = undefined;
    fake.failList = false;
    await appRepository.updateData(() => ({
      ...createDefaultAppData(),
      bookings: [
        booking("withEvent", { googleCalendarEventId: bookingEventId("withEvent") }),
        booking("deletedInGoogle", { googleCalendarEventId: "evt_deleted" }),
        booking("noEvent")
      ]
    }));
  });

  it("mirrors the doctor's events, blocks busy time, and creates no duplicates on a second run", async () => {
    fake.events = [
      doctorEvent("doc1"),
      doctorEvent(bookingEventId("withEvent"), {
        extendedProperties: { private: { [BOOKING_EVENT_PROPERTY]: "withEvent" } }
      })
    ];
    const first = await syncGoogleCalendar(NOW);
    expect(first).toMatchObject({ status: "ok", events: 1, removedBookingEvents: 1, createdBookingEvents: 1 });

    const data = await appRepository.getData();
    expect(data.googleEvents.map((event) => event.id)).toEqual(["doc1"]);
    const byId = new Map(data.bookings.map((item) => [item.id, item]));
    expect(byId.get("deletedInGoogle")?.googleCalendarEventId).toBeUndefined();
    expect(byId.get("deletedInGoogle")?.googleEventRemovedAt).toBeTruthy();
    expect(byId.get("noEvent")?.googleCalendarEventId).toBe(bookingEventId("noEvent"));
    expect(data.schedulerState.googleSync?.lastSyncAt).toBeTruthy();

    // The doctor's 14:00-15:30 event blocks that time for clients.
    const slots = computeAvailability(data, [], {
      selectedServiceIds: ["__grid__"],
      services: [{ ...data.services[0], id: "__grid__", durationMinutes: 30 }],
      dateFrom: "2026-10-28",
      daysAhead: 1
    }).slots.map((slot) => slot.startTime);
    expect(slots).not.toContain("14:00");
    expect(slots).not.toContain("15:00");

    // Second run: the new booking event is now listed as the app's own; nothing new is created.
    fake.events = [
      ...fake.events,
      doctorEvent(bookingEventId("noEvent"), {
        extendedProperties: { private: { [BOOKING_EVENT_PROPERTY]: "noEvent" } }
      })
    ];
    fake.created = [];
    const second = await syncGoogleCalendar(NOW);
    expect(second).toMatchObject({ status: "ok", events: 1, removedBookingEvents: 0, createdBookingEvents: 0 });
    expect(fake.created).toEqual([]);
  });

  it("moves a repaired event when the booking was moved during the Google call", async () => {
    fake.onCreate = async (bookingId) => {
      await appRepository.updateData((current) => ({
        ...current,
        bookings: current.bookings.map((item) => (item.id === bookingId ? { ...item, startTime: "16:00" } : item))
      }));
    };
    expect(await syncGoogleCalendar(NOW)).toMatchObject({ status: "ok", createdBookingEvents: 1 });
    expect(fake.deleted).toEqual([]);
    expect(fake.updated).toEqual([{ eventId: bookingEventId("noEvent"), startTime: "16:00" }]);
    const data = await appRepository.getData();
    expect(data.bookings.find((item) => item.id === "noEvent")?.googleCalendarEventId).toBe(bookingEventId("noEvent"));
  });

  it("deletes a repaired event again when the booking was cancelled during the Google call", async () => {
    fake.onCreate = async (bookingId) => {
      await appRepository.updateData((current) => ({
        ...current,
        bookings: current.bookings.map((item) => (item.id === bookingId ? { ...item, status: "cancelled" as const } : item))
      }));
    };
    expect(await syncGoogleCalendar(NOW)).toMatchObject({ status: "ok", createdBookingEvents: 0 });
    expect(fake.deleted).toEqual([bookingEventId("noEvent")]);
    const data = await appRepository.getData();
    expect(data.bookings.find((item) => item.id === "noEvent")?.googleCalendarEventId).toBeUndefined();
  });

  it("removes events the doctor deleted in Google from the app", async () => {
    fake.events = [doctorEvent("doc1"), doctorEvent("doc2")];
    await syncGoogleCalendar(NOW);
    fake.events = [doctorEvent("doc2", { summary: "Moved" })];
    await syncGoogleCalendar(NOW);
    const data = await appRepository.getData();
    expect(data.googleEvents.map((event) => [event.id, event.summary])).toEqual([["doc2", "Moved"]]);
  });

  it("keeps the last mirror and records the error when Google cannot be reached", async () => {
    fake.events = [doctorEvent("doc1")];
    await syncGoogleCalendar(NOW);
    fake.failList = true;
    expect(await syncGoogleCalendar(NOW)).toMatchObject({ status: "failed" });
    const data = await appRepository.getData();
    expect(data.googleEvents).toHaveLength(1);
    expect(data.schedulerState.googleSync?.lastError).toContain("500");
  });
});

describe("moving to another Google calendar", () => {
  it("creates the upcoming bookings' events there instead of taking them for deleted", async () => {
    fake.calendarId = "old@example.com";
    fake.events = [{ id: "ev1", status: "confirmed" }];
    fake.created = [];
    fake.createResult = undefined;
    fake.onCreate = undefined;
    fake.failList = false;
    await appRepository.updateData((data) => ({
      ...data,
      bookings: [booking("b1", { googleCalendarEventId: "ev1" }), booking("past", { date: "2026-10-22", status: "completed", googleCalendarEventId: "ev0" })]
    }));
    await syncGoogleCalendar(NOW);
    expect(fake.created).toEqual([]);

    fake.calendarId = "new@example.com";
    fake.events = [];
    await syncGoogleCalendar(NOW);
    expect(fake.created).toEqual(["b1"]);
    const data = await appRepository.getData();
    expect(data.bookings[0].googleCalendarEventId).toBe(bookingEventId("b1"));
    expect(data.bookings[0].googleEventRemovedAt).toBeUndefined();
    expect(data.schedulerState.googleSync?.calendarId).toBe("new@example.com");
    fake.calendarId = undefined;
  });
});

describe("event colours", () => {
  it("colours only events without a colour: bookings by treatment, a series once, not other people's invitations", () => {
    const service = { id: "s", category: "botox", name: { hy: "Botox", ru: "", en: "" }, description: { hy: "", ru: "", en: "" }, durationMinutes: 30, price: 0, active: true };
    const colors = eventsNeedingColor(
      [
        doctorEvent("b1"),
        doctorEvent("sleep_1", { summary: "Քնի ժամ", recurringEventId: "sleep" }),
        doctorEvent("sleep_2", { summary: "Քնի ժամ", recurringEventId: "sleep" }),
        doctorEvent("gym", { summary: "GYM" }),
        doctorEvent("chosen", { summary: "GYM", colorId: "3" }),
        doctorEvent("invite", { organizer: { self: false } }),
        doctorEvent("birthday", { eventType: "birthday" })
      ],
      [booking("x", { googleCalendarEventId: "b1", servicesSnapshot: [service] })]
    );
    expect(colors).toEqual([
      { id: "b1", colorId: "7" },
      { id: "sleep", colorId: "8" },
      { id: "gym", colorId: "10" }
    ]);
  });
});

describe("a separate calendar for bookings", () => {
  it("moves the bookings' events there and leaves the doctor's own ones", async () => {
    fake.moved = [];
    fake.created = [];
    fake.events = [doctorEvent("ev1"), doctorEvent("gym"), doctorEvent("ev2", { inBookingsCalendar: true })];
    await appRepository.updateData((data) => ({
      ...data,
      bookings: [booking("b1", { googleCalendarEventId: "ev1" }), booking("b2", { googleCalendarEventId: "ev2", startTime: "15:00", endTime: "16:00" })]
    }));
    await syncGoogleCalendar(NOW);
    expect(fake.moved).toEqual(["ev1"]);
    expect(fake.created).toEqual([]);
    const data = await appRepository.getData();
    expect(data.bookings.map((item) => item.googleCalendarEventId)).toEqual(["ev1", "ev2"]);
    expect(data.googleEvents.map((event) => event.id)).toEqual(["gym"]);
    fake.moved = undefined;
  });
});

it("drops the old \"Confirmed - \" from booking titles only", async () => {
  fake.titles = [];
  fake.events = [
    doctorEvent("ev1", { summary: "Confirmed - Old Name" }),
    doctorEvent("mine", { summary: "Confirmed - dinner" })
  ];
  const item = booking("b1", { googleCalendarEventId: "ev1" });
  await appRepository.updateData((data) => ({ ...data, bookings: [item] }));
  await syncGoogleCalendar(NOW);
  expect(fake.titles).toEqual([["ev1", `${item.firstName} ${item.lastName}`]]);
});

it("deletes the Google events of cancelled, no-show and deleted bookings, and no others", async () => {
  fake.deleted = [];
  fake.events = ["e1", "e2", "e3", "e4", "e5", "gym"].map((id) => doctorEvent(id));
  await appRepository.updateData((data) => ({
    ...data,
    bookings: [
      booking("b1", { googleCalendarEventId: "e1", status: "cancelled" }),
      booking("b2", { googleCalendarEventId: "e2", status: "no_show" }),
      booking("b3", { googleCalendarEventId: "e3", status: "completed", hiddenFromCalendar: true }),
      booking("b4", { googleCalendarEventId: "e4", status: "completed" }),
      booking("b5", { googleCalendarEventId: "e5" })
    ]
  }));
  await syncGoogleCalendar(NOW);
  expect(fake.deleted).toEqual(["e1", "e2", "e3"]);
});
