import { describe, expect, it } from "vitest";
import { personalEventTimes } from "./googleCalendarProvider";
import { mirrorEvents } from "./calendarSync";
import { patchSlots } from "./personalEvents";

describe("the doctor's own Google events changed from the admin", () => {
  it("sends Google the day and time in the clinic's time zone", () => {
    expect(personalEventTimes({ summary: "Gym", date: "2027-01-06", allDay: false, startTime: "08:00", endTime: "09:30" }, "Asia/Yerevan")).toEqual({
      start: { dateTime: "2027-01-06T08:00:00", timeZone: "Asia/Yerevan" },
      end: { dateTime: "2027-01-06T09:30:00", timeZone: "Asia/Yerevan" }
    });
    expect(personalEventTimes({ summary: "Late", date: "2027-01-06", allDay: false, startTime: "23:00", endTime: "24:00" }, "Asia/Yerevan").end).toEqual({
      dateTime: "2027-01-07T00:00:00",
      timeZone: "Asia/Yerevan"
    });
    expect(personalEventTimes({ summary: "Trip", date: "2027-01-06", allDay: true }, "Asia/Yerevan")).toEqual({
      start: { date: "2027-01-06" },
      end: { date: "2027-01-07" }
    });
  });

  it("shows the change in the calendar at once", () => {
    expect(patchSlots({ summary: "Gym", date: "2027-01-06", allDay: false, startTime: "08:00", endTime: "09:30" })).toEqual([
      { date: "2027-01-06", startTime: "08:00", endTime: "09:30" }
    ]);
    expect(patchSlots({ summary: "Trip", date: "2027-01-06", allDay: true })).toEqual([
      { date: "2027-01-06", startTime: "00:00", endTime: "24:00" }
    ]);
  });

  it("marks occurrences of repeating events", () => {
    const [event] = mirrorEvents(
      [
        {
          id: "gym_20270106T040000Z",
          summary: "Gym",
          recurringEventId: "gym",
          start: { dateTime: "2027-01-06T08:00:00+04:00" },
          end: { dateTime: "2027-01-06T09:00:00+04:00" }
        }
      ],
      new Set()
    );
    expect(event.recurring).toBe(true);
  });
});
