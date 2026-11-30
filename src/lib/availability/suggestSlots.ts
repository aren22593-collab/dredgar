import type { TimeSlot } from "@/types/domain";
import { minutesFromTime } from "./time";

/** "2026-12-04 17:30": the same key the availability API uses in snugSlots. */
export const slotKey = (slot: Pick<TimeSlot, "date" | "startTime">) => `${slot.date} ${slot.startTime}`;

export type PartOfDay = "any" | "morning" | "afternoon" | "evening";

export const partsOfDay: PartOfDay[] = ["any", "morning", "afternoon", "evening"];

/** Morning before 12:00, afternoon 12:00-15:59, evening from 16:00. */
export const partOfDayOf = (startTime: string): Exclude<PartOfDay, "any"> => {
  const minutes = minutesFromTime(startTime);
  if (minutes < 12 * 60) {
    return "morning";
  }
  return minutes < 16 * 60 ? "afternoon" : "evening";
};

const dayNumber = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

export type SuggestionReason = "preferredDay" | "soonest" | "convenient";

export type SlotSuggestion = {
  slot: TimeSlot;
  reason: SuggestionReason;
};

type SuggestOptions = {
  /** Slots that leave the doctor no gap (from the availability API). */
  snugSlots?: string[];
  /** The day the client picked first, if any. */
  preferredDate?: string | null;
  /** The part of the day the client prefers. */
  partOfDay?: PartOfDay;
  /** The clinic's today: without a preferred day the soonest days come first. */
  today: string;
  /** How many days to suggest. */
  limit?: number;
};

/**
 * Picks the best time on each day and returns the best few days.
 *
 * Good for the client: close to the day they picked (or as soon as possible)
 * and in the part of the day they like. Good for the doctor: a time right
 * next to another booking, a break or the edge of the working day, so the
 * day has no empty gaps.
 */
export function suggestSlots(
  slots: TimeSlot[],
  { snugSlots = [], preferredDate, partOfDay = "any", today, limit = 3 }: SuggestOptions
): SlotSuggestion[] {
  if (!slots.length) {
    return [];
  }

  const snug = new Set(snugSlots);
  const anchor = preferredDate ?? today;
  const score = (slot: TimeSlot) =>
    Math.abs(daysBetween(anchor, slot.date)) * 10 +
    (partOfDay !== "any" && partOfDayOf(slot.startTime) !== partOfDay ? 40 : 0) +
    (snug.has(slotKey(slot)) ? 0 : 5);

  const bestPerDay = new Map<string, { slot: TimeSlot; score: number }>();
  for (const slot of slots) {
    const value = score(slot);
    const current = bestPerDay.get(slot.date);
    // Slots come sorted by time, so on a tie the earlier time stays.
    if (!current || value < current.score) {
      bestPerDay.set(slot.date, { slot, score: value });
    }
  }

  const ranked = [...bestPerDay.values()]
    .sort((first, second) => first.score - second.score || first.slot.date.localeCompare(second.slot.date))
    .slice(0, limit)
    .map((entry) => entry.slot);
  const soonestDate = ranked.reduce((min, slot) => (slot.date < min ? slot.date : min), ranked[0].date);

  return ranked.map((slot) => ({
    slot,
    reason:
      preferredDate && slot.date === preferredDate
        ? "preferredDay"
        : !preferredDate && slot.date === soonestDate
          ? "soonest"
          : "convenient"
  }));
}

/** How free a day is, for the colour of its dot in the calendar. */
export type DayLoad = "free" | "few" | "full";

/** Number of free times per day; days not in the map have none. */
export function freeTimesPerDay(slots: TimeSlot[]) {
  const counts = new Map<string, number>();
  for (const slot of slots) {
    counts.set(slot.date, (counts.get(slot.date) ?? 0) + 1);
  }
  return counts;
}

export const dayLoadOf = (freeTimes: number): DayLoad =>
  freeTimes <= 0 ? "full" : freeTimes <= 3 ? "few" : "free";
