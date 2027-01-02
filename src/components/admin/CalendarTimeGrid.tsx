"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Plus, UserRound } from "lucide-react";
import type { Booking } from "@/types/domain";
import type { CalendarDaySchedule } from "@/lib/availability/calendarSchedule";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { bookingCategory } from "@/lib/calendar/eventColors";
import { BOOKING_STATUS_STYLES } from "./BookingStatusBadge";
import { getCategoryMeta } from "./ServiceCategoryBadge";
import { formatCompactDate, formatWeekdayShort, toDateKey } from "./calendarUtils";

/**
 * Height of one 30-minute row (also the touch target) is the CSS variable
 * --row: 44px (--row-base); in the week on phones and tablets less, so that
 * the whole week fits the screen width and a day takes fewer swipes. The
 * doctor's two-finger zoom multiplies it (zoom.y) and widens the columns
 * (zoom.x, the grid then scrolls sideways with the hours column fixed).
 */
const rowsHeight = (count: number, minusPx = 0) =>
  `calc(var(--row) * ${count}${minusPx ? ` - ${minusPx}px` : ""})`;
const STEP = 30;
const DEFAULT_START = 9 * 60;
const DEFAULT_END = 19 * 60;

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const label = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

type PositionedBooking = {
  booking: Booking;
  start: number;
  end: number;
  lane: number;
  lanes: number;
};

/** Side-by-side lanes for overlapping bookings (e.g. a cancelled one and its replacement). */
const layoutBookings = (bookings: Booking[]): PositionedBooking[] => {
  const items = bookings
    .map((booking) => ({
      booking,
      start: toMinutes(booking.startTime),
      end: Math.max(toMinutes(booking.endTime), toMinutes(booking.startTime) + 15)
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const result: PositionedBooking[] = [];
  let cluster: PositionedBooking[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((item) => item.lane + 1));
    cluster.forEach((item) => result.push({ ...item, lanes }));
    cluster = [];
  };

  for (const item of items) {
    if (item.start >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }

    const usedLanes = new Set(
      cluster.filter((other) => other.end > item.start).map((other) => other.lane)
    );
    let lane = 0;
    while (usedLanes.has(lane)) {
      lane += 1;
    }

    cluster.push({ ...item, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, item.end);
  }

  flush();
  return result;
};

export type GoogleDayEvent = CalendarDaySchedule["googleEvents"][number];
type DayNote = CalendarDaySchedule["notes"][number];

/**
 * The doctor's own time (personal events made in the app and his Google
 * events): one strong colour that no treatment category uses, so it never
 * looks like a client's booking (Jan 2027).
 */
// Preview (Jan 2, 2027): dark glass with a glowing pink-violet-blue edge, like Aren's "Get Started" reference.
// Chosen by Aren (Jan 2, 2027): white-to-lavender with a soft blue glow and dark text, like his "Get Started" reference.
const PERSONAL_CLASS =
  "rounded-xl border-[#c9d4ff] text-[#1e1b3a] [background:linear-gradient(180deg,#ffffff,#e6eafc)] shadow-[0_0_16px_rgba(70,110,255,0.55),inset_0_-3px_8px_rgba(110,130,230,0.22)]";

/**
 * Bookings as solid blocks with white text, like events in Google Calendar:
 * the dark shade of the treatment category's colour (Jan 2027).
 */
const DARK_BY_COLOR: Record<string, string> = {
  gray: "border-slate-800 bg-slate-600",
  rose: "border-rose-800 bg-rose-600",
  pink: "border-pink-800 bg-pink-600",
  sky: "border-sky-800 bg-sky-600",
  violet: "border-violet-900 bg-violet-700",
  amber: "border-amber-900 bg-amber-700",
  yellow: "border-yellow-900 bg-yellow-700",
  emerald: "border-emerald-800 bg-emerald-600",
  green: "border-green-800 bg-green-600",
  indigo: "border-indigo-800 bg-indigo-600",
  cyan: "border-cyan-900 bg-cyan-700",
  orange: "border-orange-800 bg-orange-600",
  teal: "border-teal-800 bg-teal-600",
  fuchsia: "border-fuchsia-800 bg-fuchsia-600",
  lime: "border-lime-900 bg-lime-700",
  red: "border-red-800 bg-red-600",
  purple: "border-purple-900 bg-purple-700",
  blue: "border-blue-800 bg-blue-600",
  stone: "border-stone-800 bg-stone-600"
};

/** An all-day Google event at the top of a day column. */
function GoogleEventChip({
  event,
  label,
  compact,
  onClick,
  pressProps
}: {
  event: GoogleDayEvent;
  label: string;
  compact: boolean;
  onClick?: () => void;
  /** Long-press handlers (move / delete menu). */
  pressProps?: Record<string, unknown>;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...pressProps}
      className={`flex items-center [-webkit-touch-callout:none] gap-1 truncate rounded-lg border py-0.5 text-left font-semibold ${compact ? "px-0.5 text-[9px] lg:px-2 lg:text-[11px]" : "px-2 text-[11px]"} ${PERSONAL_CLASS}`}
      title={`${label}: ${event.summary}`}
      data-testid="calendar-google-event"
      data-personal="true"
    >
      <UserRound className={`h-3 w-3 shrink-0 ${compact ? "hidden lg:block" : ""}`} aria-hidden="true" />
      <span className="truncate">{event.summary || label}</span>
    </button>
  );
}

export default function CalendarTimeGrid({
  days,
  bookingsByDate,
  scheduleByDate,
  selectedDateKey,
  onSelectBooking,
  onBookingMenu,
  onSelectFreeSlot,
  onSelectDay,
  onSelectNote,
  onSelectGoogleEvent,
  onPersonalMenu,
  zoom = { x: 1, y: 1 }
}: {
  days: Date[];
  bookingsByDate: Record<string, Booking[]>;
  scheduleByDate: Record<string, CalendarDaySchedule>;
  selectedDateKey: string;
  onSelectBooking: (booking: Booking) => void;
  /** A long press (or right click) on a booking: repeat / move / delete. */
  onBookingMenu?: (booking: Booking) => void;
  onSelectFreeSlot: (dateKey: string, startTime: string) => void;
  onSelectDay: (dateKey: string) => void;
  /** Opens one of the doctor's private notes for editing. */
  onSelectNote: (dateKey: string, note: DayNote) => void;
  /** Opens one of the doctor's Google Calendar events (change or delete it). */
  onSelectGoogleEvent?: (dateKey: string, event: GoogleDayEvent) => void;
  /** A long press (or right click) on a personal event: move / delete (Jan 2027). */
  onPersonalMenu?: (target: { kind: "note"; date: string; note: DayNote } | { kind: "google"; date: string; event: GoogleDayEvent }) => void;
  /** Two-finger zoom: x widens the columns, y makes the rows taller (1 = normal). */
  zoom?: { x: number; y: number };
}) {
  const { language, t } = useLanguage();
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const todayKey = toDateKey(new Date());
  const dateKeys = days.map(toDateKey);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    };
    const timeoutId = window.setTimeout(update, 0);
    const intervalId = window.setInterval(update, 60_000);
    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, []);

  // Visible hours: all 24 hours, 00:00–24:00 (Aren, Jan 2027). The working
  // hours decide where the calendar opens (see the scroll below).
  let gridStart = Number.POSITIVE_INFINITY;
  let gridEnd = Number.NEGATIVE_INFINITY;
  for (const dateKey of dateKeys) {
    const schedule = scheduleByDate[dateKey];
    if (schedule?.working && schedule.startTime && schedule.endTime) {
      gridStart = Math.min(gridStart, toMinutes(schedule.startTime));
      gridEnd = Math.max(gridEnd, toMinutes(schedule.endTime));
    }
    for (const booking of bookingsByDate[dateKey] ?? []) {
      gridStart = Math.min(gridStart, toMinutes(booking.startTime));
      gridEnd = Math.max(gridEnd, toMinutes(booking.endTime));
    }
    for (const note of schedule?.notes ?? []) {
      if (note.startTime && note.endTime) {
        gridStart = Math.min(gridStart, toMinutes(note.startTime));
        gridEnd = Math.max(gridEnd, toMinutes(note.endTime));
      }
    }
    for (const event of schedule?.googleEvents ?? []) {
      if (!event.allDay) {
        gridStart = Math.min(gridStart, toMinutes(event.startTime));
        gridEnd = Math.max(gridEnd, toMinutes(event.endTime));
      }
    }
  }
  if (!Number.isFinite(gridStart) || !Number.isFinite(gridEnd) || gridEnd <= gridStart) {
    gridStart = DEFAULT_START;
    gridEnd = DEFAULT_END;
  }
  gridStart = 0;
  gridEnd = 24 * 60;
  // Where the calendar opens: the earliest working start of the shown days.
  const workStarts = dateKeys
    .map((dateKey) => scheduleByDate[dateKey])
    .filter((schedule) => schedule?.working && schedule.startTime)
    .map((schedule) => toMinutes(schedule!.startTime!));
  const workStart = workStarts.length ? Math.min(...workStarts) : DEFAULT_START;

  const rows = Array.from(
    { length: (gridEnd - gridStart) / STEP },
    (_, index) => gridStart + index * STEP
  );
  const height = rowsHeight(rows.length);
  /** Distance from the top of the grid, in CSS. */
  const top = (minutes: number, plusPx = 0) => rowsHeight((minutes - gridStart) / STEP, -plusPx);
  /** Height of a block from..to, never smaller than minRows. */
  const span = (from: number, to: number, minRows: number, minusPx = 0) =>
    rowsHeight(Math.max(minRows, (to - from) / STEP), minusPx);
  const isWeek = days.length > 1;
  const columns = isWeek
    ? `var(--times) repeat(${days.length}, minmax(0, 1fr))`
    : "var(--times) minmax(0, 1fr)";
  // The week below 1024px is compact: seven narrow columns, short texts.
  const small = isWeek ? "text-[9px] leading-tight lg:text-[11px] lg:leading-normal" : "text-[11px]";

  // Long press on a booking (half a second, without moving) opens its menu;
  // the click that ends that press must not open the booking itself.
  const pressTimer = useRef<number | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const pressFired = useRef(false);
  const endPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressStart.current = null;
  };
  const longPress = (open: (() => void) | undefined) =>
    open
      ? {
          onPointerDown: (event: React.PointerEvent) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            pressFired.current = false;
            pressStart.current = { x: event.clientX, y: event.clientY };
            if (pressTimer.current) window.clearTimeout(pressTimer.current);
            pressTimer.current = window.setTimeout(() => {
              pressFired.current = true;
              pressTimer.current = null;
              open();
            }, 500);
          },
          onPointerMove: (event: React.PointerEvent) => {
            const start = pressStart.current;
            if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) endPress();
          },
          onPointerUp: endPress,
          onPointerLeave: endPress,
          onPointerCancel: endPress,
          onContextMenu: (event: React.MouseEvent) => {
            event.preventDefault();
            endPress();
            if (!pressFired.current) open();
            pressFired.current = true;
          }
        }
      : {};
  const pressHandlers = (booking: Booking) => longPress(onBookingMenu ? () => onBookingMenu(booking) : undefined);
  /** A short tap after a long press is not a tap. */
  const tap = (action: (() => void) | undefined) =>
    action
      ? () => {
          if (pressFired.current) {
            pressFired.current = false;
            return;
          }
          action();
        }
      : undefined;
  const noteMenu = (dateKey: string, note: DayNote) =>
    longPress(onPersonalMenu ? () => onPersonalMenu({ kind: "note", date: dateKey, note }) : undefined);
  const googleMenu = (dateKey: string, event: GoogleDayEvent) =>
    longPress(onPersonalMenu ? () => onPersonalMenu({ kind: "google", date: dateKey, event }) : undefined);

  // The grid scrolls inside its frame (the day row stays on top). When another
  // week or day is shown, it opens half an hour before the working day starts.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef("");
  const periodKey = `${dateKeys[0]}:${days.length}:${workStart}`;
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || scrolledFor.current === periodKey) return;
    scrolledFor.current = periodKey;
    const target = Math.max(gridStart, workStart - 30);
    const row = scroller.querySelector<HTMLElement>(`[data-row-minutes="${target - (target % STEP)}"]`);
    if (row) scroller.scrollTop = row.offsetTop;
  }, [periodKey, gridStart, workStart]);

  return (
    <div
      ref={scrollerRef}
      className={`max-h-[calc(100dvh-15rem)] overflow-y-auto lg:overscroll-contain border border-champagne/70 bg-porcelain shadow-soft lg:max-h-[calc(100dvh-7rem)] ${zoom.x > 1 ? "overflow-x-auto" : "overflow-x-hidden"} ${
        isWeek
          ? "-mx-3 rounded-2xl [--row-base:36px] [--times:1.9rem] sm:mx-0 lg:rounded-[2rem] lg:[--row-base:44px] lg:[--times:3.5rem]"
          : "rounded-[2rem] [--row-base:44px] [--times:3.5rem]"
      }`}
      style={{ "--row": `calc(var(--row-base) * ${zoom.y})` } as CSSProperties}
      data-testid={isWeek ? "calendar-week-grid" : "calendar-day-grid"}
      data-zoom-x={zoom.x.toFixed(2)}
      data-zoom-y={zoom.y.toFixed(2)}
    >
      <div
        className="min-w-full"
        style={{ display: "grid", gridTemplateColumns: columns, width: zoom.x > 1 ? `${zoom.x * 100}%` : undefined }}
      >
        <div className="sticky left-0 top-0 z-30 border-b border-champagne/70 bg-pearl" />
        {days.map((date, index) => {
          const dateKey = dateKeys[index];
          const isToday = dateKey === todayKey;
          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDay(dateKey)}
              data-testid={`calendar-day-header-${dateKey}`}
              className={`sticky top-0 z-20 min-w-0 border-b border-l border-champagne/70 py-2 text-center ${isWeek ? "px-0 lg:px-2" : "px-2"} ${
                selectedDateKey === dateKey ? "bg-white" : "bg-pearl"
              }`}
            >
              <span className={`block truncate font-bold uppercase text-graphite/55 ${isWeek ? "text-[10px] lg:text-[11px] lg:tracking-[0.12em]" : "text-[11px] tracking-[0.12em]"}`}>
                {formatWeekdayShort(date, language)}
              </span>
              <span
                className={`mt-1 inline-flex min-h-7 items-center justify-center rounded-xl px-2 text-sm font-semibold ${
                  isToday ? "bg-ink text-white" : "text-ink"
                }`}
              >
                {isWeek ? (
                  <>
                    <span className="lg:hidden">{date.getDate()}</span>
                    <span className="hidden lg:inline">{formatCompactDate(date, language)}</span>
                  </>
                ) : (
                  formatCompactDate(date, language)
                )}
              </span>
              {scheduleByDate[dateKey]?.override ? (
                <span className={`mt-1 block font-semibold text-amber-800 ${isWeek ? "break-words text-[9px] leading-tight lg:truncate lg:text-[10px]" : "truncate text-[10px]"}`} data-testid={`calendar-override-${dateKey}`}>
                  {scheduleByDate[dateKey].override!.enabled
                    ? `${scheduleByDate[dateKey].startTime}–${scheduleByDate[dateKey].endTime}`
                    : t.dayPlan.offBadge}
                </span>
              ) : null}
            </button>
          );
        })}

        <div className="sticky left-0 z-10 bg-porcelain" style={{ height }}>
          {rows.map((minutes) => (
            <div
              key={minutes}
              className={`relative border-b border-champagne/40 text-right font-semibold text-graphite/50 ${isWeek ? "pr-0.5 text-[9px] lg:pr-2 lg:text-[11px]" : "pr-2 text-[11px]"}`}
              style={{ height: rowsHeight(1) }}
              data-row-minutes={minutes}
            >
              {minutes % 60 === 0 ? <span className="relative top-0.5">{label(minutes)}</span> : null}
            </div>
          ))}
          {/* The end of the day, so all 24 hours are marked. */}
          <span
            className={`absolute bottom-0.5 right-0 font-semibold text-graphite/50 ${isWeek ? "pr-0.5 text-[9px] lg:pr-2 lg:text-[11px]" : "pr-2 text-[11px]"}`}
            data-testid="calendar-day-end"
          >
            24:00
          </span>
        </div>

        {days.map((date, index) => {
          const dateKey = dateKeys[index];
          const schedule = scheduleByDate[dateKey];
          const dayBookings = layoutBookings(bookingsByDate[dateKey] ?? []);
          const allDayEvents = (schedule?.googleEvents ?? []).filter((event) => event.allDay);
          const dayNotes = (schedule?.notes ?? []).filter((note) => !note.startTime);
          const timedNotes = (schedule?.notes ?? []).filter((note) => note.startTime && note.endTime);
          const timedEvents = (schedule?.googleEvents ?? []).filter((event) => !event.allDay);
          const unavailable = [
            ...(schedule?.breaks ?? []).map((item) => ({ ...item, text: t.calendar.breakTime })),
            ...(schedule?.blocked ?? []).map((item) => ({
              ...item,
              text: item.reason || t.calendar.blockedTime
            }))
          ];

          return (
            <div
              key={dateKey}
              className={`relative min-w-0 border-l border-champagne/70 ${schedule?.working === false ? "bg-graphite/[0.04]" : "bg-white/70"}`}
              style={{ height }}
              data-testid={`calendar-column-${dateKey}`}
            >
              {/* Any empty half hour opens a new booking: the doctor may book on a day off,
                  in a closed day or outside the hours (the free slots above are the
                  public ones). */}
              {rows.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onSelectFreeSlot(dateKey, label(minutes))}
                  className={`block w-full cursor-copy border-b hover:bg-sage/[0.06] ${minutes % 60 === 0 ? "border-champagne/50" : "border-champagne/25"}`}
                  style={{ height: rowsHeight(1) }}
                  aria-label={`${label(minutes)}`}
                  data-testid={`calendar-cell-${dateKey}-${label(minutes)}`}
                />
              ))}

              {schedule?.working === false ? (
                <p
                  className={`pointer-events-none absolute top-3 break-words text-center font-semibold text-graphite/50 ${isWeek ? "inset-x-0.5 text-[9px] leading-tight lg:inset-x-2 lg:text-xs" : "inset-x-2 text-xs"}`}
                  data-testid={`calendar-day-off-${dateKey}`}
                >
                  {t.calendar.dayOff}
                </p>
              ) : null}

              {allDayEvents.length || dayNotes.length ? (
                <div className={`absolute top-1 z-[7] grid grid-cols-[minmax(0,1fr)] gap-1 ${isWeek ? "inset-x-0.5 lg:inset-x-1" : "inset-x-1"}`}>
                  {dayNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={tap(() => onSelectNote(dateKey, note))}
                      {...noteMenu(dateKey, note)}
                      className={`flex min-h-6 [-webkit-touch-callout:none] items-center gap-1 truncate rounded-lg border py-0.5 text-left font-semibold ${PERSONAL_CLASS} ${small} ${isWeek ? "px-0.5 lg:px-2" : "px-2"}`}
                      title={`${t.calendar.addPersonalEvent} · ${note.text}`}
                      data-testid="calendar-note"
                      data-personal="true"
                    >
                      <UserRound className={`h-3 w-3 shrink-0 ${isWeek ? "hidden lg:block" : ""}`} aria-hidden="true" />
                      <span className="truncate">{note.text}</span>
                    </button>
                  ))}
                  {allDayEvents.map((event) => (
                    <GoogleEventChip
                      key={`${event.id}-allday`}
                      event={event}
                      label={t.calendar.googleAllDay}
                      compact={isWeek}
                      onClick={tap(onSelectGoogleEvent ? () => onSelectGoogleEvent(dateKey, event) : undefined)}
                      pressProps={googleMenu(dateKey, event)}
                    />
                  ))}
                </div>
              ) : null}

              {timedEvents.map((event) => (
                <button
                  type="button"
                  key={`${event.id}-${event.startTime}`}
                  onClick={tap(onSelectGoogleEvent ? () => onSelectGoogleEvent(dateKey, event) : undefined)}
                  {...googleMenu(dateKey, event)}
                  className={`absolute inset-x-0 z-[4] [-webkit-touch-callout:none] overflow-hidden text-left font-semibold ${small} ${isWeek ? "border-l-2 px-0.5 py-0.5 lg:border-l-4 lg:px-2 lg:py-1" : "border-l-4 px-2 py-1"} ${PERSONAL_CLASS} ${
                    event.busy ? "" : "border-dashed opacity-70"
                  }`}
                  style={{
                    top: top(toMinutes(event.startTime)),
                    height: span(toMinutes(event.startTime), toMinutes(event.endTime), 0.5)
                  }}
                  title={`${t.calendar.googleEvent}: ${event.summary}`}
                  data-testid="calendar-google-event"
                  data-personal="true"
                >
                  {isWeek ? <span className="block break-words lg:hidden">{event.summary || t.calendar.googleEvent}</span> : null}
                  <span className={`truncate ${isWeek ? "hidden lg:flex lg:items-center lg:gap-1" : "flex items-center gap-1"}`}>
                    <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {event.startTime}–{event.endTime} · {event.summary || t.calendar.googleEvent}
                    {event.busy ? "" : ` (${t.calendar.googleFree})`}
                  </span>
                </button>
              ))}

              {unavailable.map((item) => (
                <div
                  key={`${item.startTime}-${item.endTime}-${item.text}`}
                  className={`pointer-events-none absolute inset-x-0 overflow-hidden bg-[repeating-linear-gradient(135deg,rgba(60,60,60,0.06)_0,rgba(60,60,60,0.06)_6px,transparent_6px,transparent_12px)] py-1 font-semibold text-graphite/55 ${small} ${isWeek ? "truncate px-0.5 lg:px-2" : "px-2"}`}
                  style={{
                    top: top(toMinutes(item.startTime)),
                    height: span(toMinutes(item.startTime), toMinutes(item.endTime), 0.5)
                  }}
                >
                  {item.text}
                </div>
              ))}

              {(schedule?.freeSlots ?? []).map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  onClick={() => onSelectFreeSlot(dateKey, slot.startTime)}
                  className={`group absolute flex items-center gap-1 border border-dashed border-sage/40 text-[11px] font-semibold text-sage/80 transition hover:border-sage hover:bg-sage/10 focus:outline-none focus:ring-2 focus:ring-sage/40 ${
                    isWeek
                      ? "inset-x-0.5 justify-center rounded-lg lg:inset-x-1 lg:justify-start lg:rounded-xl lg:px-2"
                      : "inset-x-1 rounded-xl px-2"
                  }`}
                  style={{ top: top(toMinutes(slot.startTime), 2), height: rowsHeight(1, 4) }}
                  aria-label={`${t.calendar.freeSlot} ${slot.startTime}`}
                  data-testid={`free-slot-${dateKey}-${slot.startTime}`}
                >
                  <Plus className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" aria-hidden="true" />
                  <span className={isWeek ? "hidden lg:inline" : ""}>{slot.startTime}</span>
                </button>
              ))}

              {dayBookings.map(({ booking, start, end, lane, lanes }) => {
                const style = BOOKING_STATUS_STYLES[booking.status];
                const faded = booking.status === "cancelled" || booking.status === "no_show";
                // Every booking in the dark shade of its category; the dot keeps the status
                // colour, and a visit still waiting for an answer has a dashed edge.
                const category = getCategoryMeta(bookingCategory(booking));
                const waiting = booking.status === "pending" || booking.status === "reschedule_requested";
                return (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => {
                      if (pressFired.current) {
                        pressFired.current = false;
                        return;
                      }
                      onSelectBooking(booking);
                    }}
                    {...pressHandlers(booking)}
                    className={`absolute z-[5] overflow-hidden border text-left shadow-sm transition [-webkit-touch-callout:none] hover:z-10 hover:shadow-soft ${isWeek ? "flex flex-col justify-start rounded-md px-0.5 py-0.5 lg:block lg:rounded-xl lg:px-2 lg:py-1" : "rounded-xl px-2 py-1"} ${isWeek ? "border-l-[3px] lg:border-l-4" : "border-l-4"} ${DARK_BY_COLOR[category.color] ?? DARK_BY_COLOR.gray} text-white ${waiting ? "border-dashed" : ""} ${faded ? "opacity-60" : ""}`}
                    style={{
                      top: top(start, 1),
                      height: span(start, end, 1, 2),
                      left: `calc(${(lane / lanes) * 100}% + 1px)`,
                      width: `calc(${100 / lanes}% - 2px)`
                    }}
                    data-testid={`calendar-booking-${booking.id}`}
                    data-waiting={waiting ? "true" : undefined}
                  >
                    {isWeek ? (
                      <span className="block lg:hidden">
                        <span className="block text-[9px] font-bold leading-tight">{booking.startTime}</span>
                        {/* First and last name on their own lines: a narrow column never splits a word. */}
                        {[booking.firstName, booking.lastName].filter(Boolean).map((part, partIndex) => (
                          <span
                            key={partIndex}
                            className={`block overflow-hidden whitespace-nowrap text-[10px] font-semibold leading-[1.2] tracking-tight ${faded ? "line-through" : ""}`}
                          >
                            {part}
                          </span>
                        ))}
                      </span>
                    ) : null}
                    <span className={isWeek ? "hidden lg:block" : "block"}>
                    <span className="flex items-center gap-1.5 text-[11px] font-bold">
                      <span className={`h-2 w-2 shrink-0 rounded-full ring-1 ring-white ${style.dotClass}`} aria-hidden="true" />
                      {booking.startTime}–{booking.endTime}
                    </span>
                    <span className={`block truncate text-xs font-semibold ${faded ? "line-through" : ""}`}>
                      {`${booking.firstName} ${booking.lastName}`.trim()}
                    </span>
                    <span className="block truncate text-[11px] text-white/80">
                      {booking.servicesSnapshot.map((service) => service.name[language]).join(", ")}
                    </span>
                    </span>
                  </button>
                );
              })}

              {/* A personal event with a time closes that time: a full block like a booking, in the personal colour. */}
              {timedNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={tap(() => onSelectNote(dateKey, note))}
                  {...noteMenu(dateKey, note)}
                  className={`absolute inset-x-0 z-[5] [-webkit-touch-callout:none] overflow-hidden border text-left font-semibold shadow-sm transition hover:z-10 hover:shadow-soft ${PERSONAL_CLASS} ${isWeek ? "rounded-md border-l-[3px] px-0.5 py-0.5 lg:rounded-xl lg:border-l-4 lg:px-2 lg:py-1" : "rounded-xl border-l-4 px-2 py-1"}`}
                  style={{
                    top: top(toMinutes(note.startTime!), 1),
                    height: span(toMinutes(note.startTime!), toMinutes(note.endTime!), 1, 2)
                  }}
                  title={`${t.calendar.addPersonalEvent} ${note.startTime}–${note.endTime} · ${note.text}`}
                  data-testid="calendar-note"
                  data-personal="true"
                >
                  {isWeek ? (
                    <span className="block lg:hidden">
                      <span className="block text-[9px] font-bold leading-tight">{note.startTime}</span>
                      <span className="block break-words text-[10px] leading-[1.2]">{note.text}</span>
                    </span>
                  ) : null}
                  <span className={isWeek ? "hidden lg:block" : "block"}>
                    <span className="flex items-center gap-1.5 text-[11px] font-bold">
                      <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                      {note.startTime}–{note.endTime}
                    </span>
                    <span className="block truncate text-xs">{note.text}</span>
                  </span>
                </button>
              ))}

              {dateKey === todayKey && nowMinutes !== null && nowMinutes >= gridStart && nowMinutes <= gridEnd ? (
                <div
                  className="pointer-events-none absolute inset-x-0 z-[6] h-0.5 bg-red-500"
                  style={{ top: top(nowMinutes) }}
                  aria-hidden="true"
                >
                  <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500" />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
