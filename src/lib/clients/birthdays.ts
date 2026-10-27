import { addDays } from "@/lib/availability/time";

/**
 * Birthdays in clinic dates. A birthday on 29 February is celebrated on
 * 28 February in years without that day.
 */

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** "MM-DD" of a stored birth date (YYYY-MM-DD or MM-DD), or "" when unknown. */
export function birthMonthDay(birthDate: string | undefined): string {
  if (!birthDate) {
    return "";
  }
  const match = /^(?:\d{4}-)?(\d{2})-(\d{2})/.exec(birthDate.trim());
  return match ? `${match[1]}-${match[2]}` : "";
}

/** The client's birthday in `year` (YYYY-MM-DD), or "" when unknown. */
export function birthdayInYear(birthDate: string | undefined, year: number): string {
  const monthDay = birthMonthDay(birthDate);
  if (!monthDay) {
    return "";
  }
  return monthDay === "02-29" && !isLeapYear(year) ? `${year}-02-28` : `${year}-${monthDay}`;
}

/** Whether the birthday falls on `today`. */
export const isBirthdayOn = (birthDate: string | undefined, today: string) =>
  birthdayInYear(birthDate, Number(today.slice(0, 4))) === today;

/** Whether the birthday falls within `today` .. `today + days` (inclusive). */
export function isBirthdayWithin(birthDate: string | undefined, today: string, days: number): boolean {
  for (let offset = 0; offset <= days; offset += 1) {
    if (isBirthdayOn(birthDate, addDays(today, offset))) {
      return true;
    }
  }
  return false;
}

/** Whether the birthday is in the same month as `today`. */
export const isBirthdayThisMonth = (birthDate: string | undefined, today: string) =>
  birthMonthDay(birthDate).slice(0, 2) === today.slice(5, 7);
