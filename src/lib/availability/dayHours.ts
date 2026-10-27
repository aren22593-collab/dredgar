import type { DayOverride, WorkingHours } from "@/types/domain";
import { getDayOfWeek } from "./time";

/**
 * The hours of one date: the doctor's override for that date (a day off or
 * other hours, set in the calendar) when there is one, else the weekly
 * schedule for its weekday. Shared by the server and the public booking form.
 */
export function workingHoursForDate(
  schedule: {
    workingHours: WorkingHours[];
    dayOverrides?: Array<Pick<DayOverride, "date" | "enabled" | "startTime" | "endTime" | "breaks">>;
  },
  date: string
): WorkingHours | undefined {
  const dayOfWeek = getDayOfWeek(date);
  const override = schedule.dayOverrides?.find((item) => item.date === date);

  if (override) {
    return {
      dayOfWeek,
      enabled: override.enabled,
      startTime: override.startTime,
      endTime: override.endTime,
      breaks: override.enabled ? override.breaks : []
    };
  }

  return schedule.workingHours.find((item) => item.dayOfWeek === dayOfWeek);
}
