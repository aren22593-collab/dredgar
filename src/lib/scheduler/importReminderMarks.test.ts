import { describe, expect, it } from "vitest";
import type { Booking, Settings } from "@/types/domain";
import { hasImportReminderMark, releaseImportReminderMarks } from "./reminders";

const now = new Date("2027-01-02T10:00:00Z"); // 14:00 in Yerevan
const stamp = "2027-01-01T14:32:46.658Z";
const booking = (id: string, date: string, extra: Partial<Booking> = {}) =>
  ({
    id,
    date,
    startTime: "13:00",
    status: "confirmed",
    createdAt: stamp,
    reminder: { slot: `${date} 13:00`, createdAt: stamp },
    ...extra
  }) as Booking;

describe("releaseImportReminderMarks", () => {
  it("takes the import marks off upcoming visits from tomorrow on, once", () => {
    const data = {
      settings: {} as Settings,
      bookings: [
        booking("tomorrow", "2027-01-03"),
        booking("today", "2027-01-02"),
        booking("sent", "2027-01-04", { reminder: { slot: "2027-01-04 13:00", createdAt: "2027-01-03T14:00:00Z", queueItemId: "q1" } }),
        booking("cancelled", "2027-01-05", { status: "cancelled" })
      ]
    };
    const first = releaseImportReminderMarks(data, now);
    expect(first.released).toBe(1);
    const byId = Object.fromEntries(first.data.bookings.map((item) => [item.id, item]));
    expect(byId.tomorrow.reminder).toBeUndefined();
    expect(hasImportReminderMark(byId.today)).toBe(true);
    expect(byId.sent.reminder?.queueItemId).toBe("q1");
    expect(byId.cancelled.reminder).toBeDefined();
    expect(first.data.settings.importedReminderMarksReleasedAt).toBe(now.toISOString());

    const again = releaseImportReminderMarks({ ...first.data, bookings: [booking("new", "2027-01-09")] }, now);
    expect(again.released).toBe(0);
    expect(again.data.bookings[0].reminder).toBeDefined();
  });
});
