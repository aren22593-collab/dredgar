import { describe, expect, it } from "vitest";
import type { Booking, Settings } from "@/types/domain";
import { isQuietMinute, isQuietTime, nextSendableInstant } from "./quietHours";
import { isReminderDue, reminderInstant, reminderSlotKey } from "./reminders";
import { isMorningRunDue } from "./scheduler";

// Clinic zone is Asia/Yerevan (UTC+4): 18:00 clinic = 14:00Z.
const settings = {
  reminderTime: "18:00",
  quietHoursStart: "21:00",
  quietHoursEnd: "09:00",
  smsReminderOffsets: [1]
} as Settings;

const booking = (patch: Partial<Booking> = {}): Booking =>
  ({
    id: "booking_1",
    firstName: "Anna",
    lastName: "P",
    phone: "+37491000000",
    selectedServiceIds: [],
    servicesSnapshot: [],
    totalDurationMinutes: 60,
    totalPrice: 0,
    date: "2026-10-20",
    startTime: "11:00",
    endTime: "12:00",
    status: "confirmed",
    createdAt: "2026-10-10T08:00:00.000Z",
    updatedAt: "2026-10-10T08:00:00.000Z",
    ...patch
  }) as Booking;

describe("quiet hours", () => {
  it("wraps around midnight", () => {
    expect(isQuietMinute(21 * 60, "21:00", "09:00")).toBe(true);
    expect(isQuietMinute(3 * 60, "21:00", "09:00")).toBe(true);
    expect(isQuietMinute(9 * 60, "21:00", "09:00")).toBe(false);
    expect(isQuietMinute(20 * 60 + 59, "21:00", "09:00")).toBe(false);
  });

  it("supports a range inside one day and no quiet hours", () => {
    expect(isQuietMinute(13 * 60, "13:00", "14:00")).toBe(true);
    expect(isQuietMinute(14 * 60, "13:00", "14:00")).toBe(false);
    expect(isQuietMinute(3 * 60, "00:00", "00:00")).toBe(false);
  });

  it("uses clinic time", () => {
    expect(isQuietTime(new Date("2026-10-19T16:59:00Z"), settings)).toBe(false); // 20:59
    expect(isQuietTime(new Date("2026-10-19T17:00:00Z"), settings)).toBe(true); // 21:00
  });

  it("moves a night message to the end of the quiet hours", () => {
    // 23:30 clinic -> 09:00 next day.
    expect(nextSendableInstant(new Date("2026-10-19T19:30:00Z"), settings).toISOString()).toBe(
      "2026-10-20T05:00:00.000Z"
    );
    // 02:00 clinic -> 09:00 the same day.
    expect(nextSendableInstant(new Date("2026-10-19T22:00:00Z"), settings).toISOString()).toBe(
      "2026-10-20T05:00:00.000Z"
    );
    const day = new Date("2026-10-19T10:00:00Z");
    expect(nextSendableInstant(day, settings)).toBe(day);
  });
});

describe("reminders", () => {
  it("is due at the reminder time the day before, by default 18:00", () => {
    expect(reminderInstant(booking(), settings).toISOString()).toBe("2026-10-19T14:00:00.000Z");
    expect(isReminderDue(booking(), new Date("2026-10-19T13:59:00Z"), settings)).toBe(false);
    expect(isReminderDue(booking(), new Date("2026-10-19T14:00:00Z"), settings)).toBe(true);
  });

  it("honours the configured days and time", () => {
    const custom = { ...settings, reminderTime: "10:30", smsReminderOffsets: [2] } as Settings;
    expect(reminderInstant(booking(), custom).toISOString()).toBe("2026-10-18T06:30:00.000Z");
  });

  it("is created once per visit time, again after a reschedule", () => {
    const now = new Date("2026-10-19T15:00:00Z");
    const reminded = booking({ reminder: { slot: "2026-10-20 11:00", createdAt: "x" } });
    expect(isReminderDue(reminded, now, settings)).toBe(false);
    const moved = { ...reminded, startTime: "12:00" };
    expect(reminderSlotKey(moved)).toBe("2026-10-20 12:00");
    expect(isReminderDue(moved, now, settings)).toBe(true);
  });

  it("is skipped for other statuses, late bookings and visits about to start", () => {
    const now = new Date("2026-10-19T15:00:00Z");
    expect(isReminderDue(booking({ status: "pending" }), now, settings)).toBe(false);
    expect(isReminderDue(booking({ createdAt: "2026-10-19T14:30:00.000Z" }), now, settings)).toBe(
      false
    );
    // Visit at 11:00 clinic (07:00Z); at 09:30 clinic it is too late.
    expect(isReminderDue(booking(), new Date("2026-10-20T05:30:00Z"), settings)).toBe(false);
    expect(
      isReminderDue(booking(), now, { ...settings, smsReminderEnabled: false } as Settings)
    ).toBe(false);
  });
});

describe("morning run", () => {
  it("runs once a day after the quiet hours end", () => {
    const before = new Date("2026-10-20T04:59:00Z"); // 08:59 clinic
    const after = new Date("2026-10-20T05:00:00Z"); // 09:00 clinic
    expect(isMorningRunDue(before, settings, "2026-10-19")).toBe(false);
    expect(isMorningRunDue(after, settings, "2026-10-19")).toBe(true);
    expect(isMorningRunDue(after, settings, "2026-10-20")).toBe(false);
    expect(isMorningRunDue(after, settings, undefined)).toBe(true);
  });
});
