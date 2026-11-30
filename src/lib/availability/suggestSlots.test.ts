import { describe, expect, it } from "vitest";
import { computeAvailability } from "@/lib/availability/getAvailability";
import {
  dayLoadOf,
  freeTimesPerDay,
  partOfDayOf,
  slotKey,
  suggestSlots
} from "@/lib/availability/suggestSlots";
import { createDefaultAppData } from "@/lib/data/defaultData";
import type { AppData, Booking, TimeSlot } from "@/types/domain";

const slot = (date: string, startTime: string, endTime = startTime): TimeSlot => ({ date, startTime, endTime });

describe("suggestSlots", () => {
  const slots = [
    slot("2026-12-01", "10:00"),
    slot("2026-12-01", "15:00"),
    slot("2026-12-02", "11:00"),
    slot("2026-12-02", "17:00"),
    slot("2026-12-04", "10:30"),
    slot("2026-12-04", "18:00")
  ];

  it("without a chosen day offers the soonest days, one time per day", () => {
    const result = suggestSlots(slots, { today: "2026-12-01" });
    expect(result.map((entry) => entry.slot.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-04"]);
    expect(result[0]).toMatchObject({ reason: "soonest", slot: { startTime: "10:00" } });
  });

  it("puts the client's day first and then the days around it", () => {
    const result = suggestSlots(slots, { today: "2026-12-01", preferredDate: "2026-12-04" });
    expect(result[0]).toMatchObject({ reason: "preferredDay", slot: { date: "2026-12-04" } });
    expect(result.map((entry) => entry.slot.date)).toEqual(["2026-12-04", "2026-12-02", "2026-12-01"]);
  });

  it("prefers the part of the day the client likes, even a day later", () => {
    const result = suggestSlots(slots, { today: "2026-12-01", partOfDay: "evening" });
    expect(result.map((entry) => slotKey(entry.slot))).toEqual([
      "2026-12-02 17:00",
      "2026-12-04 18:00",
      "2026-12-01 10:00"
    ]);
  });

  it("among equal times takes the one that leaves the doctor no gap", () => {
    const sameDay = [slot("2026-12-01", "10:00"), slot("2026-12-01", "10:30"), slot("2026-12-01", "11:00")];
    const result = suggestSlots(sameDay, { today: "2026-12-01", snugSlots: [slotKey(sameDay[2])] });
    expect(result[0].slot.startTime).toBe("11:00");
  });

  it("returns nothing when there is no free time", () => {
    expect(suggestSlots([], { today: "2026-12-01" })).toEqual([]);
  });
});

describe("calendar helpers", () => {
  it("names the part of the day", () => {
    expect(partOfDayOf("09:30")).toBe("morning");
    expect(partOfDayOf("12:00")).toBe("afternoon");
    expect(partOfDayOf("16:00")).toBe("evening");
  });

  it("counts free times per day and turns them into a load", () => {
    const counts = freeTimesPerDay([slot("2026-12-01", "10:00"), slot("2026-12-01", "11:00"), slot("2026-12-02", "10:00")]);
    expect(counts.get("2026-12-01")).toBe(2);
    expect(dayLoadOf(0)).toBe("full");
    expect(dayLoadOf(2)).toBe("few");
    expect(dayLoadOf(8)).toBe("free");
  });
});

describe("snugSlots from computeAvailability", () => {
  // 2026-09-30 is a Wednesday: 10:00-19:00 with a 13:00-14:00 break.
  const data = (): AppData => {
    const base = createDefaultAppData();
    const consultation = base.services.find((service) => service.id === "consultation-primary")!;
    const booking: Booking = {
      id: "b1",
      firstName: "A",
      lastName: "B",
      phone: "+37477000001",
      selectedServiceIds: ["hour"],
      servicesSnapshot: [],
      totalDurationMinutes: 60,
      totalPrice: 0,
      date: "2026-09-30",
      startTime: "15:00",
      endTime: "16:00",
      status: "confirmed",
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-01T00:00:00.000Z"
    };
    return {
      ...base,
      services: [{ ...consultation, id: "hour", durationMinutes: 60, active: true }],
      bookings: [booking],
      blockedTimes: []
    };
  };

  it("marks times at the day's edges, around the break and next to bookings", () => {
    const result = computeAvailability(data(), [], { selectedServiceIds: ["hour"], dateFrom: "2026-09-30", daysAhead: 1 });
    const snug = result.snugSlots.map((key) => key.split(" ")[1]);
    expect(snug).toEqual(["10:00", "12:00", "14:00", "16:00", "18:00"]);
    expect(snug).not.toContain("10:30");
  });
});
