"use client";

import type { Booking } from "@/types/domain";
import { useLanguage } from "@/lib/i18n/useLanguage";
import CalendarDayCell from "./CalendarDayCell";
import { formatCompactDate, getMonthDays, getWeekDays, toDateKey } from "./calendarUtils";

export type CalendarViewMode = "month" | "week" | "day";

export default function CalendarMonthView({
  viewMode,
  visibleDate,
  bookingsByDate,
  freeCountByDate = {},
  googleCountByDate = {},
  dayInfoByDate = {},
  selectedDateKey,
  onSelectDay
}: {
  viewMode: CalendarViewMode;
  visibleDate: Date;
  bookingsByDate: Record<string, Booking[]>;
  freeCountByDate?: Record<string, number>;
  googleCountByDate?: Record<string, number>;
  /** Private notes count and the day's own hours, if any. */
  dayInfoByDate?: Record<string, { notes: number; override?: { enabled: boolean } }>;
  selectedDateKey: string;
  onSelectDay: (dateKey: string) => void;
}) {
  const { language, t } = useLanguage();
  const todayKey = toDateKey(new Date());
  const currentMonth = visibleDate.getMonth();
  const days =
    viewMode === "month"
      ? getMonthDays(visibleDate)
      : viewMode === "week"
        ? getWeekDays(visibleDate)
        : [visibleDate];

  if (viewMode === "day") {
    const dateKey = toDateKey(visibleDate);
    return (
      <div className="rounded-[2rem] border border-champagne/70 bg-porcelain p-3 shadow-soft">
        <CalendarDayCell
          date={visibleDate}
          dateKey={dateKey}
          bookings={bookingsByDate[dateKey] ?? []}
          isCurrentMonth
          isToday={dateKey === todayKey}
          isSelected={selectedDateKey === dateKey}
          onSelect={onSelectDay}
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border lg:rounded-[2rem] border-champagne/70 bg-porcelain shadow-soft">
      <div className={`grid ${viewMode === "week" ? "grid-cols-7" : "grid-cols-7"} border-b border-champagne/70 bg-pearl`}>
        {t.weekdays.slice(1).concat(t.weekdays[0]).map((day, index) => (
          <div
            key={day}
            className="truncate px-0.5 py-2 text-center text-[10px] font-bold uppercase text-graphite/55 lg:px-2 lg:py-3 lg:text-xs lg:tracking-[0.14em]"
          >
            <span className="hidden lg:inline">{day}</span>
            <span className="lg:hidden">{day.slice(0, 3)}</span>
            {viewMode === "week" ? (
              <span className="mt-1 block text-[10px] normal-case tracking-normal text-graphite/45">
                {formatCompactDate(days[index], language)}
              </span>
            ) : null}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 p-1 lg:gap-3 lg:p-3">
        {days.map((date) => {
          const dateKey = toDateKey(date);

          return (
            <CalendarDayCell
              key={dateKey}
              date={date}
              dateKey={dateKey}
              bookings={bookingsByDate[dateKey] ?? []}
              freeCount={freeCountByDate[dateKey] ?? 0}
              googleCount={googleCountByDate[dateKey] ?? 0}
              noteCount={dayInfoByDate[dateKey]?.notes ?? 0}
              override={dayInfoByDate[dateKey]?.override}
              isCurrentMonth={viewMode !== "month" || date.getMonth() === currentMonth}
              isToday={dateKey === todayKey}
              isSelected={selectedDateKey === dateKey}
              onSelect={onSelectDay}
            />
          );
        })}
      </div>
    </div>
  );
}
