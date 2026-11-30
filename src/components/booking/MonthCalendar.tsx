"use client";

import { useMemo } from "react";
import type { Language } from "@/data/translations";
import { formatMonthShort, formatMonthYear, formatWeekdayShort } from "@/lib/i18n/formatDate";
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
  /** data-testid of the calendar: `${name}-calendar`. */
  name: string;
};

const dotClass: Record<CalendarDayStatus, string> = {
  free: "bg-emerald-500",
  few: "bg-amber-400",
  full: "bg-rose-300",
  off: "bg-transparent",
  unknown: "bg-transparent"
};

const monthOf = (date: string) => date.slice(0, 7);

/**
 * The booking window as calendar weeks (Monday first): only the weeks that
 * hold bookable days, so on a phone nothing is wasted on past days and a new
 * month simply continues below. A coloured dot under each day shows how free it is.
 */
export default function MonthCalendar({
  language,
  firstDate,
  lastDate,
  selected,
  onSelect,
  dayInfo,
  testIdPrefix,
  name
}: MonthCalendarProps) {
  const weekdays = useMemo(
    // 2026-11-30 is a Monday.
    () => Array.from({ length: 7 }, (_, index) => formatWeekdayShort(addDays("2026-11-30", index), language)),
    [language]
  );

  const days = useMemo(() => {
    const start = addDays(firstDate, -((getDayOfWeek(firstDate) + 6) % 7));
    const end = addDays(lastDate, (7 - getDayOfWeek(lastDate)) % 7);
    const list: string[] = [];
    for (let date = start; date <= end; date = addDays(date, 1)) {
      list.push(date);
    }
    return list;
  }, [firstDate, lastDate]);

  const title = useMemo(() => {
    const first = monthOf(firstDate);
    const last = monthOf(lastDate);
    if (first === last) return formatMonthYear(firstDate, language);
    const months: string[] = [];
    for (let date = `${first}-01`; monthOf(date) <= last; date = addDays(`${monthOf(date)}-28`, 4).slice(0, 7) + "-01") {
      months.push(formatMonthYear(date, language));
    }
    return months.join(" – ");
  }, [firstDate, lastDate, language]);

  return (
    <div className="rounded-3xl border border-champagne/60 bg-white/80 p-3 shadow-sm" data-testid={`${name}-calendar`}>
      <p className="mb-2 px-1 text-center text-base font-semibold text-ink" data-testid={`${name}-month`}>
        {title}
      </p>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-1 text-[11px] font-semibold uppercase text-graphite/55">
            {weekday}
          </span>
        ))}
        {days.map((date) => {
          const outside = date < firstDate || date > lastDate;
          if (outside) {
            return (
              <span key={date} className="flex aspect-square min-h-11 items-center justify-center text-sm text-graphite/20">
                {Number(date.slice(8))}
              </span>
            );
          }

          const info = dayInfo(date);
          const isSelected = selected === date;
          const isToday = date === firstDate;
          const startsMonth = date.endsWith("-01");

          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              disabled={info.disabled}
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}${date}`}
              data-status={info.status}
              className={`flex aspect-square min-h-11 flex-col items-center justify-center rounded-2xl text-sm font-semibold transition ${
                isSelected
                  ? "bg-ink text-white shadow-soft"
                  : info.disabled
                    ? "text-graphite/30"
                    : "text-ink hover:bg-pearl"
              } ${isToday && !isSelected ? "ring-1 ring-ink/30" : ""} ${info.status === "off" ? "line-through decoration-graphite/30" : ""}`}
            >
              {startsMonth ? (
                <span className={`text-[9px] font-semibold uppercase leading-none ${isSelected ? "text-white/80" : "text-clinic"}`}>
                  {formatMonthShort(date, language)}
                </span>
              ) : null}
              <span className="leading-tight">{Number(date.slice(8))}</span>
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
