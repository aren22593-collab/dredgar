import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { workingHoursForDate } from "@/lib/availability/dayHours";
import { computeAvailability } from "@/lib/availability/getAvailability";
import { buildCalendarSchedule } from "@/lib/availability/calendarSchedule";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import type { Booking, Client } from "@/types/domain";
import { createCalendarNote, deleteCalendarNote, updateCalendarNote } from "./calendarNotes";
import { applyDayPlan, findAffectedBookings, PAST_DATE } from "./dayPlan";

const WEDNESDAY = "2026-10-28";
const OLD = "2026-10-01T00:00:00.000Z";
const NOW = new Date("2026-10-26T08:00:00Z"); // Monday 12:00 in Yerevan

const booking = (id: string, startTime: string, endTime: string, patch: Partial<Booking> = {}): Booking => ({
  id,
  clientId: `client_${id}`,
  firstName: `Name${id}`,
  lastName: "K",
  phone: "+37491000001",
  selectedServiceIds: [],
  servicesSnapshot: [],
  totalDurationMinutes: 60,
  totalPrice: 0,
  date: WEDNESDAY,
  startTime,
  endTime,
  status: "confirmed",
  createdAt: OLD,
  updatedAt: OLD,
  ...patch
});

const client = (id: string, patch: Partial<Client> = {}): Client => ({
  id: `client_${id}`,
  fullName: `Name${id} K`,
  firstName: `Name${id}`,
  phone: "+37491000001",
  normalizedPhone: "+37491000001",
  status: "active",
  isVip: false,
  isBlacklisted: false,
  preferredChannel: "sms",
  createdAt: OLD,
  updatedAt: OLD,
  ...patch
});

const bookings = [
  booking("1", "10:00", "11:00"),
  booking("2", "16:00", "17:00"),
  booking("3", "17:30", "18:30", { status: "pending" }),
  booking("4", "15:00", "16:00", { status: "cancelled" })
];

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("PUBLIC_SITE_URL", "https://dredgar.am");
  await appRepository.updateData(() => ({
    ...createDefaultAppData(),
    bookings,
    clients: bookings.map((item) => client(item.id))
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("hours of a date", () => {
  it("uses the date's override, else the weekly schedule", () => {
    const data = createDefaultAppData();
    expect(workingHoursForDate(data, WEDNESDAY)).toMatchObject({ enabled: true, startTime: "10:00", endTime: "19:00" });
    const withOverride = {
      ...data,
      dayOverrides: [{ date: WEDNESDAY, enabled: true, startTime: "12:00", endTime: "15:00", breaks: [], updatedAt: OLD }]
    };
    expect(workingHoursForDate(withOverride, WEDNESDAY)).toMatchObject({ enabled: true, startTime: "12:00", breaks: [] });
    expect(workingHoursForDate(withOverride, "2026-10-29")).toMatchObject({ startTime: "10:00" });
  });

  it("free slots and the calendar follow the override", () => {
    const data = {
      ...createDefaultAppData(),
      dayOverrides: [{ date: WEDNESDAY, enabled: true, startTime: "12:00", endTime: "13:00", breaks: [], updatedAt: OLD }]
    };
    const service = { ...data.services[0], durationMinutes: 30 };
    const { slots } = computeAvailability(data, [], {
      selectedServiceIds: [service.id],
      services: [service],
      dateFrom: WEDNESDAY,
      daysAhead: 1
    });
    expect(slots.map((slot) => slot.startTime)).toEqual(["12:00", "12:30"]);

    const off = { ...data, dayOverrides: [{ ...data.dayOverrides[0], enabled: false, reason: "conference" }] };
    const [day] = buildCalendarSchedule(off, [], WEDNESDAY, WEDNESDAY, { date: "2026-10-26", minutes: 0 });
    expect(day).toMatchObject({ working: false, freeSlots: [], override: { enabled: false, reason: "conference" } });
  });
});

describe("day off / other hours", () => {
  it("lists active bookings that no longer fit (outside hours or in a new break)", async () => {
    const data = await appRepository.getData();
    const shorter = { enabled: true, startTime: "10:00", endTime: "16:00", breaks: [{ startTime: "10:30", endTime: "11:00" }] };
    expect(findAffectedBookings(data, { date: WEDNESDAY, hours: shorter }, NOW).map((item) => item.id)).toEqual(["1", "2", "3"]);
    const later = { ...shorter, endTime: "19:00", breaks: [] };
    expect(findAffectedBookings(data, { date: WEDNESDAY, hours: later }, NOW)).toEqual([]);
  });

  it("saves nothing until the doctor confirms the affected bookings", async () => {
    const result = await applyDayPlan(
      { date: WEDNESDAY, hours: { enabled: false, startTime: "10:00", endTime: "19:00", breaks: [] }, confirmedBookingIds: ["1"] },
      NOW
    );
    expect(result.status).toBe("needs_confirmation");
    expect(result.status === "needs_confirmation" && result.affected.map((item) => item.id)).toEqual(["1", "2", "3"]);
    const data = await appRepository.getData();
    expect(data.dayOverrides).toEqual([]);
    expect(data.bookings.find((item) => item.id === "1")?.status).toBe("confirmed");
  });

  it("after confirmation: saves the day, cancels the affected visits and asks each client to rebook", async () => {
    const result = await applyDayPlan(
      {
        date: WEDNESDAY,
        hours: { enabled: true, startTime: "10:00", endTime: "16:00", breaks: [], reason: "  seminar " },
        confirmedBookingIds: ["2", "3"]
      },
      NOW
    );
    expect(result.status).toBe("saved");
    if (result.status !== "saved") return;
    expect(result.override).toMatchObject({ date: WEDNESDAY, enabled: true, endTime: "16:00", reason: "seminar" });
    expect(result.moved.map((item) => [item.bookingId, item.status])).toEqual([
      ["2", "sent"],
      ["3", "sent"]
    ]);

    const data = await appRepository.getData();
    expect(data.bookings.find((item) => item.id === "1")?.status).toBe("confirmed");
    for (const id of ["2", "3"]) {
      const moved = data.bookings.find((item) => item.id === id)!;
      expect(moved).toMatchObject({ status: "cancelled", cancelledBy: "doctor" });
      expect(moved.scheduleChangeAt).toBeTruthy();
    }
    const messages = data.smsQueue.filter((item) => item.type === "booking_schedule_change");
    expect(messages).toHaveLength(2);
    expect(messages[0].message).toContain("https://dredgar.am");
    // The usual "cancelled" text is not sent on top of it.
    expect(data.smsQueue.some((item) => item.type === "booking_cancelled")).toBe(false);
  });

  it("can skip the messages, goes back to the weekly schedule, and refuses past days", async () => {
    const result = await applyDayPlan(
      {
        date: WEDNESDAY,
        hours: { enabled: false, startTime: "10:00", endTime: "19:00", breaks: [] },
        confirmedBookingIds: ["1", "2", "3"],
        notify: false
      },
      NOW
    );
    expect(result.status === "saved" && result.moved.every((item) => item.status === "not_notified")).toBe(true);
    expect((await appRepository.getData()).smsQueue).toEqual([]);

    const reset = await applyDayPlan({ date: WEDNESDAY, hours: null, confirmedBookingIds: [] }, NOW);
    expect(reset).toMatchObject({ status: "saved", moved: [] });
    expect((await appRepository.getData()).dayOverrides).toEqual([]);

    await expect(applyDayPlan({ date: "2026-10-25", hours: null, confirmedBookingIds: [] }, NOW)).rejects.toThrow(PAST_DATE);
  });

  it("on today, visits that already started are not touched", async () => {
    await appRepository.updateData((data) => ({
      ...data,
      bookings: [booking("t1", "11:00", "12:30", { date: "2026-10-26" }), booking("t2", "15:00", "16:00", { date: "2026-10-26" })]
    }));
    const data = await appRepository.getData();
    const affected = findAffectedBookings(
      data,
      { date: "2026-10-26", hours: { enabled: false, startTime: "10:00", endTime: "19:00", breaks: [] } },
      NOW
    );
    expect(affected.map((item) => item.id)).toEqual(["t2"]);
  });
});

describe("private calendar notes", () => {
  it("create, edit (whole day / time range), delete; shown in the calendar only", async () => {
    const note = await createCalendarNote({ date: WEDNESDAY, text: "  Buy gloves ", startTime: "12:00", endTime: "12:30" });
    expect(note).toMatchObject({ text: "Buy gloves", startTime: "12:00", endTime: "12:30" });

    const edited = await updateCalendarNote(note.id, { date: WEDNESDAY, text: "Call the supplier" });
    expect(edited.startTime).toBeUndefined();
    expect(edited.createdAt).toBe(note.createdAt);

    const data = await appRepository.getData();
    const [day] = buildCalendarSchedule(data, [], WEDNESDAY, WEDNESDAY, { date: "2026-10-26", minutes: 0 });
    expect(day.notes).toEqual([{ id: note.id, text: "Call the supplier", startTime: undefined, endTime: undefined }]);
    // A note never blocks booking time.
    expect(day.freeSlots.length).toBeGreaterThan(0);
    const site = await appRepository.getPublicSiteData();
    expect(JSON.stringify(site)).not.toContain("Call the supplier");

    await deleteCalendarNote(note.id);
    expect((await appRepository.getData()).calendarNotes).toEqual([]);
    await expect(deleteCalendarNote(note.id)).rejects.toThrow("Note not found");
  });

  it("the public site gets the day's hours but not the private reason", async () => {
    await applyDayPlan(
      { date: "2026-10-29", hours: { enabled: false, startTime: "10:00", endTime: "19:00", breaks: [], reason: "Private trip" }, confirmedBookingIds: [] },
      NOW
    );
    const site = await appRepository.getPublicSiteData();
    expect(site.dayOverrides).toEqual([{ date: "2026-10-29", enabled: false, startTime: "10:00", endTime: "19:00", breaks: [] }]);
    expect(JSON.stringify(site)).not.toContain("Private trip");
  });
});
