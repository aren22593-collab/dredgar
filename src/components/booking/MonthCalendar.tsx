"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type { Language } from "@/data/translations";
import { formatMonthYear, formatWeekdayShort } from "@/lib/i18n/formatDate";
import { addDays, getDayOfWeek } from "@/lib/availability/time";

export type CalendarDayStatus = "free" | "few" | "full" | "off" | "unknown";

export type CalendarDayInfo = {
  status: CalendarDayStatus;
  disabled: boolean;
};

type MonthCalendarProps = {
  language: Language;
  /** First date that can be chosen (the clinic's today). */
  firstDate: string;
  /** Last date that can be chosen (end of the booking window). */
  lastDate: string;
  selected: string | null;
  onSelect: (date: string) => void;
  dayInfo: (date: string) => CalendarDayInfo;
  /** data-testid of each day is `${testIdPrefix}${date}`. */
  testIdPrefix: string;
  /** data-testid of the calendar and its arrows: `${name}-calendar`, `${name}-prev-month`, `${name}-next-month`. */
  name: string;
  labels: { prev: string; next: string };
};

const dotClass: Record<CalendarDayStatus, string> = {
  free: "bg-sage",
  few: "bg-champagne",
  full: "bg-blush",
  off: "bg-transparent",
  unknown: "bg-transparent"
};

const monthOf = (date: string) => date.slice(0, 7);

const shiftMonth = (month: string, delta: number) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const value = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
};

/**
 * A whole month (weeks start on Monday) with arrows to the other months of
 * the booking window. A small dot under a day shows how free it is.
 */
export default function MonthCalendar({
  language,
  firstDate,
  lastDate,
  selected,
  onSelect,
  dayInfo,
  testIdPrefix,
  name,
  labels
}: MonthCalendarProps) {
  const [month, setMonth] = useState(() => monthOf(selected ?? firstDate));
  const firstMonth = monthOf(firstDate);
  const lastMonth = monthOf(lastDate);

  const [movedByHand, setMovedByHand] = useState(false);

  // A day chosen elsewhere (the other calendar, a suggested time) brings its month into view.
  const [shownSelection, setShownSelection] = useState(selected);
  if (selected !== shownSelection) {
    setShownSelection(selected);
    if (selected) {
      setMonth(monthOf(selected));
    }
  }

  // With nothing chosen, open on the month of the first day that can be booked
  // (on the last day of a month, today is often full: the next month opens).
  let firstOpen = firstDate;
  for (let index = 0, date = firstDate; index < 14 && date <= lastDate; index += 1, date = addDays(date, 1)) {
    if (!dayInfo(date).disabled) {
      firstOpen = date;
      break;
    }
  }
  if (!selected && !movedByHand && month !== monthOf(firstOpen)) {
    setMonth(monthOf(firstOpen));
  }

  const weekdays = useMemo(
    // 2026-11-30 is a Monday.
    () => Array.from({ length: 7 }, (_, index) => formatWeekdayShort(addDays("2026-11-30", index), language)),
    [language]
  );

  const cells = useMemo(() => {
    const first = `${month}-01`;
    const lead = (getDayOfWeek(first) + 6) % 7;
    const days: Array<string | null> = Array.from({ length: lead }, () => null);
    for (let date = first; monthOf(date) === month; date = addDays(date, 1)) {
      days.push(date);
    }
    return days;
  }, [month]);

  return (
    <div className="min-w-0 rounded-2xl border border-champagne/60 bg-porcelain p-3" data-testid={`${name}-calendar`} data-month={month}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setMovedByHand(true);
            setMonth((current) => shiftMonth(current, -1));
          }}
          disabled={month <= firstMonth}
          aria-label={labels.prev}
          data-testid={`${name}-prev-month`}
          className="grid h-11 w-11 place-items-center rounded-full border border-champagne/70 bg-white/80 text-ink transition hover:border-ink/35 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="text-base font-semibold text-ink" data-testid={`${name}-month`}>
          {formatMonthYear(`${month}-01`, language)}
        </p>
        <button
          type="button"
          onClick={() => {
            setMovedByHand(true);
            setMonth((current) => shiftMonth(current, 1));
          }}
          disabled={month >= lastMonth}
          aria-label={labels.next}
          data-testid={`${name}-next-month`}
          className="grid h-11 w-11 place-items-center rounded-full border border-champagne/70 bg-white/80 text-ink transition hover:border-ink/35 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-1 text-[11px] font-semibold uppercase text-graphite/55">
            {weekday}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) {
            return <span key={`blank-${index}`} />;
          }

          const outside = date < firstDate || date > lastDate;
          const info: CalendarDayInfo = outside ? { status: "unknown", disabled: true } : dayInfo(date);
          const isSelected = selected === date;
          const isToday = date === firstDate;

          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              disabled={info.disabled}
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}${date}`}
              data-status={info.status}
              className={`flex aspect-square min-h-10 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition ${
                isSelected
                  ? "border-ink bg-ink text-white shadow-soft"
                  : info.disabled
                    ? "border-transparent text-graphite/30"
                    : "border-champagne/60 bg-white/82 text-ink hover:border-ink/40"
              } ${isToday && !isSelected ? "ring-1 ring-ink/30" : ""} ${info.status === "off" && !outside ? "line-through decoration-graphite/30" : ""}`}
            >
              <span>{Number(date.slice(8))}</span>
              <span
                className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                  isSelected && info.status !== "off" && info.status !== "unknown" ? "bg-white" : dotClass[info.status]
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
