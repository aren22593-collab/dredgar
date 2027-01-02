import type { AppData, Service, TimeSlot } from "@/types/domain";
import { computeAvailability } from "./getAvailability";
import type { SlotLowerBound } from "./bookingWindow";
import { workingHoursForDate } from "./dayHours";
import { addDays } from "./time";

/** Grid step of the admin calendar and the size of one "free slot". */
export const CALENDAR_SLOT_MINUTES = 30;

export type CalendarDaySchedule = {
  date: string;
  /** false on a day off: no working hours, no free slots. */
  working: boolean;
  startTime?: string;
  endTime?: string;
  breaks: Array<{ startTime: string; endTime: string }>;
  blocked: Array<{ startTime: string; endTime: string; reason?: string }>;
  /** The doctor's own Google Calendar events on this day (busy ones block time). */
  googleEvents: Array<{
    id: string;
    summary: string;
    startTime: string;
    endTime: string;
    allDay: boolean;
    busy: boolean;
    htmlLink?: string;
    /** A repeating event's occurrence (editing changes only this one). */
    recurring?: boolean;
    /** The event spans several days (only its title can be changed from the admin). */
    multiDay?: boolean;
  }>;
  /** Set when this date has its own hours or is a day off (not the weekly schedule). */
  override?: { enabled: boolean; reason?: string };
  /** The doctor's private notes on this day (whole-day ones first). */
  notes: Array<{ id: string; startTime?: string; endTime?: string; text: string }>;
  /** Free 30-minute slots, computed exactly like the public availability. */
  freeSlots: TimeSlot[];
};

// A neutral 30-minute "service" used only to size the grid slots, so free
// slots come from the same code path as getAvailability (working hours,
// breaks, blocked times, Google busy time, active bookings, "not in the past").
const gridService: Service = {
  id: "__calendar_grid__",
  category: "other",
  name: { hy: "", ru: "", en: "" },
  description: { hy: "", ru: "", en: "" },
  durationMinutes: CALENDAR_SLOT_MINUTES,
  price: 0,
  active: true
};

export function buildCalendarSchedule(
  data: AppData,
  googleBusy: TimeSlot[],
  from: string,
  to: string,
  notBefore: SlotLowerBound
): CalendarDaySchedule[] {
  const days: CalendarDaySchedule[] = [];

  for (let date = from; date <= to && days.length < 62; date = addDays(date, 1)) {
    const hours = workingHoursForDate(data, date);
    const override = (data.dayOverrides ?? []).find((item) => item.date === date);
    const working = Boolean(hours?.enabled);
    const { slots } = working
      ? computeAvailability(data, googleBusy, {
          selectedServiceIds: [gridService.id],
          services: [gridService],
          dateFrom: date,
          daysAhead: 1,
          limit: 96,
          notBefore
        })
      : { slots: [] };

    days.push({
      date,
      working,
      startTime: working ? hours?.startTime : undefined,
      endTime: working ? hours?.endTime : undefined,
      breaks: working ? (hours?.breaks ?? []) : [],
      blocked: data.blockedTimes
        .filter((blocked) => blocked.date === date)
        .map(({ startTime, endTime, reason }) => ({ startTime, endTime, reason })),
      googleEvents: (data.googleEvents ?? []).flatMap((event) =>
        event.slots
          .filter((slot) => slot.date === date)
          .map((slot) => ({
            id: event.id,
            summary: event.summary,
            startTime: slot.startTime,
            endTime: slot.endTime,
            allDay: event.allDay || (slot.startTime === "00:00" && slot.endTime === "24:00"),
            busy: event.busy,
            htmlLink: event.htmlLink,
            ...(event.recurring ? { recurring: true } : {}),
            ...(event.slots.length > 1 ? { multiDay: true } : {})
          }))
      ),
      override: override ? { enabled: override.enabled, reason: override.reason } : undefined,
      notes: (data.calendarNotes ?? [])
        .filter((note) => note.date === date)
        .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""))
        .map(({ id, startTime, endTime, text }) => ({ id, startTime, endTime, text })),
      freeSlots: slots
    });
  }

  return days;
}
