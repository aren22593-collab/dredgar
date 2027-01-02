"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatMonthYear } from "@/lib/i18n/formatDate";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsLeftRight,
  ChevronsRightLeft,
  ChevronsUpDown,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserRound
} from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { isShownInCalendar } from "@/lib/bookings/bookingStatus";
import type { Booking, Service } from "@/types/domain";
import type { CalendarDaySchedule } from "@/lib/availability/calendarSchedule";
import { useBookingsChanged } from "@/lib/admin/bookingUpdates";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import BookingDetailsDrawer, {
  type BookingDetailsAction
} from "./BookingDetailsDrawer";
import CalendarNoteModal, { type CalendarNoteDraft } from "./CalendarNoteModal";
import GoogleEventModal, { type GoogleEventDraft } from "./GoogleEventModal";
import AddChoiceModal from "./AddChoiceModal";
import DayHoursModal from "./DayHoursModal";
import CalendarMonthView, { type CalendarViewMode } from "./CalendarMonthView";
import CalendarSummary from "./CalendarSummary";
import CalendarTimeGrid from "./CalendarTimeGrid";
import DayBookingsDrawer from "./DayBookingsDrawer";
import ManualBookingModal from "./ManualBookingModal";
import BookingActionMenu from "./BookingActionMenu";
import PersonalEventMenu, { type PersonalMenuTarget } from "./PersonalEventMenu";
import {
  formatCompactDate,
  formatDateTitle,
  formatMonth,
  getMonthRange,
  getWeekDays,
  toDateKey
} from "./calendarUtils";

const getRangeForView = (visibleDate: Date, viewMode: CalendarViewMode) => {
  if (viewMode === "month") {
    return getMonthRange(visibleDate);
  }

  if (viewMode === "week") {
    const week = getWeekDays(visibleDate);
    return {
      from: toDateKey(week[0]),
      to: toDateKey(week[week.length - 1])
    };
  }

  const dateKey = toDateKey(visibleDate);
  return { from: dateKey, to: dateKey };
};

type GoogleSyncState = {
  configured: boolean;
  lastSyncAt?: string;
  lastErrorAt?: string;
  lastError?: string;
};

const formatSyncTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "—";

const viewStorageKey = "dr_edgar_admin_calendar_view";
const zoomStorageKey = "dr_edgar_admin_calendar_zoom";

/** Two-finger / Ctrl+wheel zoom of the week and day grid: x = column width, y = row height. */
type CalendarZoom = { x: number; y: number };
const NORMAL_ZOOM: CalendarZoom = { x: 1, y: 1 };
const clampZoom = (zoom: CalendarZoom): CalendarZoom => ({
  x: Math.round(Math.min(3, Math.max(1, zoom.x)) * 100) / 100,
  y: Math.round(Math.min(2.5, Math.max(0.6, zoom.y)) * 100) / 100
});
const viewModes: CalendarViewMode[] = ["day", "week", "month"];



export default function AdminCalendar() {
  const { language, t } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [schedule, setSchedule] = useState<CalendarDaySchedule[]>([]);
  const [visibleDate, setVisibleDate] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));
  const [viewMode, setViewModeState] = useState<CalendarViewMode>("week");
  const [loading, setLoading] = useState(true);
  const [loadingAction, setLoadingAction] = useState("");
  const [dayDrawerOpen, setDayDrawerOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  // For changing a booking's procedures in the drawer.
  const [services, setServices] = useState<Service[]>([]);
  const [manualBookingOpen, setManualBookingOpen] = useState(false);
  const [manualBookingClientId, setManualBookingClientId] = useState<string>();
  const [manualBookingTime, setManualBookingTime] = useState<string>();
  /** A long press on a booking: its small menu (repeat / move / delete). */
  const [menuBooking, setMenuBooking] = useState<Booking | null>(null);
  const [personalMenu, setPersonalMenu] = useState<PersonalMenuTarget | null>(null);
  /** "Repeat the visit": the booking window filled with the same client and procedures. */
  const [repeatOf, setRepeatOf] = useState<{
    clientId?: string;
    fullName: string;
    phone: string;
    serviceIds: string[];
    duration: number;
    date: string;
    startTime: string;
  } | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [googleSync, setGoogleSync] = useState<GoogleSyncState | null>(null);
  const [googleSyncing, setGoogleSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [noteDraft, setNoteDraft] = useState<CalendarNoteDraft | null>(null);
  const [googleDraft, setGoogleDraft] = useState<GoogleEventDraft | null>(null);
  /** "Add" first asks: personal event or client booking (date, and time when a slot was tapped). */
  const [addChoice, setAddChoice] = useState<{ dateKey: string; startTime?: string } | null>(null);
  const [dayHoursOpen, setDayHoursOpen] = useState(false);
  const [zoom, setZoomState] = useState<CalendarZoom>(NORMAL_ZOOM);
  const zoomRef = useRef<CalendarZoom>(NORMAL_ZOOM);
  const setZoom = useCallback((next: CalendarZoom) => {
    const clamped = clampZoom(next);
    zoomRef.current = clamped;
    setZoomState(clamped);
    try {
      window.localStorage.setItem(zoomStorageKey, JSON.stringify(clamped));
    } catch {
      // Private mode: the size is just not remembered.
    }
  }, []);

  // The size chosen last time, on this device.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        const stored = JSON.parse(window.localStorage.getItem(zoomStorageKey) ?? "null") as CalendarZoom | null;
        if (stored && Number.isFinite(stored.x) && Number.isFinite(stored.y)) {
          const clamped = clampZoom(stored);
          zoomRef.current = clamped;
          setZoomState(clamped);
        }
      } catch {
        // Nothing stored or unreadable: the normal size.
      }
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const visibleRange = useMemo(
    () => getRangeForView(visibleDate, viewMode),
    [visibleDate, viewMode]
  );

  /** quiet: a background refresh keeps the calendar on screen, also when it fails. */
  const loadBookings = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const params = new URLSearchParams(visibleRange);
      const response = await adminFetch(`/api/admin/calendar/bookings?${params.toString()}`);
      const data = (await response.json()) as {
        bookings?: Booking[];
        schedule?: CalendarDaySchedule[];
      };
      setBookings(data.bookings ?? []);
      setSchedule(data.schedule ?? []);
    } catch {
      if (!quiet) {
        setBookings([]);
        setSchedule([]);
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [visibleRange]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadBookings();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadBookings]);

  useBookingsChanged(() => void loadBookings(true));

  useEffect(() => {
    let active = true;
    adminFetch("/api/admin/services")
      .then((response) => response.json())
      .then((data) => {
        if (active) setServices((data.services ?? []) as Service[]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    adminFetch("/api/admin/google/sync")
      .then((response) => response.json())
      .then((data: GoogleSyncState) => setGoogleSync(data))
      .catch(() => setGoogleSync(null));
  }, []);

  // The newest loadBookings (it changes with the visible range), for the refresh button below.
  const loadRef = useRef(loadBookings);
  useEffect(() => {
    loadRef.current = loadBookings;
  }, [loadBookings]);

  /**
   * "Refresh" (Aren, Jan 2027): back to this week in the Week view, Google
   * Calendar synced at once (not in up to 2 minutes), then everything reloaded.
   */
  const refreshAll = async () => {
    const today = new Date();
    setViewMode("week");
    setVisibleDate(today);
    setSelectedDateKey(toDateKey(today));
    setRefreshing(true);
    try {
      if (googleSync?.configured) {
        try {
          const response = await adminFetch("/api/admin/google/sync", { method: "POST" });
          const data = await response.json();
          if (response.ok) setGoogleSync({ configured: true, ...data });
        } catch {
          // The calendar is reloaded anyway.
        }
      }
      // Let the week change land first, so the newest range is loaded.
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      await loadRef.current();
    } finally {
      setRefreshing(false);
    }
  };

  const syncGoogleNow = async () => {
    setGoogleSyncing(true);
    setNotice(null);
    try {
      const response = await adminFetch("/api/admin/google/sync", { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(translateApiError(data, t));
      }
      setGoogleSync({ configured: true, ...data });
      setNotice(
        data.success
          ? { type: "success", text: t.calendar.googleSynced }
          : { type: "error", text: t.calendar.googleSyncFailed.replace("{time}", formatSyncTime(data.lastErrorAt)) }
      );
      await loadBookings();
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    } finally {
      setGoogleSyncing(false);
    }
  };

  // Remembered view; on a first visit phones start with the day view, where
  // the hourly grid is readable without horizontal scrolling.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(viewStorageKey);
      } catch {
        stored = null;
      }
      if (viewModes.includes(stored as CalendarViewMode)) {
        setViewModeState(stored as CalendarViewMode);
      } else if (window.matchMedia("(max-width: 639px)").matches) {
        setViewModeState("day");
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const setViewMode = (mode: CalendarViewMode) => {
    // The Day view opens on the day chosen last (a tap on the day at the top).
    if (mode === "day" && viewMode !== "day") {
      setVisibleDate(new Date(`${selectedDateKey}T00:00:00`));
    }
    setViewModeState(mode);
    try {
      window.localStorage.setItem(viewStorageKey, mode);
    } catch {
      // Private mode: the choice just is not remembered.
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const clientId = new URLSearchParams(window.location.search).get("clientId");
      if (clientId) {
        setManualBookingClientId(clientId);
        setManualBookingOpen(true);
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const filteredBookings = useMemo(
    () =>
      bookings
        .filter(isShownInCalendar)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [bookings]
  );

  const bookingsByDate = useMemo(() => {
    return filteredBookings.reduce<Record<string, Booking[]>>((acc, booking) => {
      acc[booking.date] = [...(acc[booking.date] ?? []), booking];
      return acc;
    }, {});
  }, [filteredBookings]);

  const scheduleByDate = useMemo(
    () =>
      schedule.reduce<Record<string, CalendarDaySchedule>>((acc, day) => {
        acc[day.date] = day;
        return acc;
      }, {}),
    [schedule]
  );

  const googleCountByDate = useMemo(
    () =>
      schedule.reduce<Record<string, number>>((acc, day) => {
        acc[day.date] = new Set(day.googleEvents.map((event) => event.id)).size;
        return acc;
      }, {}),
    [schedule]
  );

  const dayInfoByDate = useMemo(
    () =>
      schedule.reduce<Record<string, { notes: number; override?: { enabled: boolean } }>>((acc, day) => {
        acc[day.date] = { notes: day.notes.length, override: day.override };
        return acc;
      }, {}),
    [schedule]
  );

  const freeCountByDate = useMemo(
    () =>
      schedule.reduce<Record<string, number>>((acc, day) => {
        acc[day.date] = day.freeSlots.length;
        return acc;
      }, {}),
    [schedule]
  );

  // Month view shows the whole 6-week grid; totals cover only the month itself.
  const summaryRange = useMemo(() => {
    if (viewMode !== "month") {
      return visibleRange;
    }
    const first = new Date(visibleDate.getFullYear(), visibleDate.getMonth(), 1);
    const last = new Date(visibleDate.getFullYear(), visibleDate.getMonth() + 1, 0);
    return { from: toDateKey(first), to: toDateKey(last) };
  }, [viewMode, visibleDate, visibleRange]);
  const inSummaryRange = (date: string) =>
    date >= summaryRange.from && date <= summaryRange.to;

  const selectedDayBookings = bookingsByDate[selectedDateKey] ?? [];
  function movePeriod(direction: number) {
    setVisibleDate((date) => {
      if (viewMode === "month") {
        return new Date(date.getFullYear(), date.getMonth() + direction, 1);
      }

      const next = new Date(date);
      next.setDate(date.getDate() + direction * (viewMode === "week" ? 7 : 1));
      return next;
    });
  }

  /** A month's full name ("Դեկտեմբեր"), without the year. */
  const formatMonthName = (month: number, lang: typeof language) =>
    formatMonthYear(new Date(2026, month, 1), lang).replace(/\s*2026\s*/, "").replace(/\s*г\.?$/, "").trim();

  /** Year / month picker: that month in the month view. */
  function jumpToMonth(year: number, month: number) {
    setVisibleDate(new Date(year, month, 1));
    setViewMode("month");
  }

  /** A tap on the day at the top: that day's settings (day off / special hours). */
  const openDaySettings = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setDayHoursOpen(true);
  };

  // Swipe (finger or mouse drag) or a sideways trackpad scroll moves the
  // calendar one period back or forward.
  const swipeRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const wheelSum = useRef(0);
  const wheelLock = useRef(0);
  const movePeriodRef = useRef<(direction: number) => void>(() => undefined);
  /** True while two fingers are on the calendar (a zoom, not a swipe). */
  const pinching = useRef(false);
  useEffect(() => {
    movePeriodRef.current = movePeriod;
  });

  /**
   * The grid that scrolls sideways when the days are widened (zoom), or null
   * when it fits the screen. Then a sideways swipe moves the days, and only a
   * new swipe at the edge changes the week (Aren, Jan 2027).
   */
  const wideGrid = useCallback(() => {
    const grid = swipeRef.current?.querySelector<HTMLElement>("[data-zoom-x]");
    return grid && grid.scrollWidth - grid.clientWidth > 2 ? grid : null;
  }, []);
  const panStart = useRef<{ left: number; atLeft: boolean; atRight: boolean } | null>(null);
  /** Next week opens at its Monday, the previous one at its Sunday (widened days). */
  const showWeekEdge = useCallback(
    (direction: number) => {
      window.setTimeout(() => {
        const grid = wideGrid();
        if (grid) grid.scrollLeft = direction > 0 ? 0 : grid.scrollWidth;
      }, 60);
    },
    [wideGrid]
  );

  const onSwipeDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // A second finger: the swipe becomes a zoom.
    if (pinching.current || (swipeStart.current && swipeStart.current.id !== event.pointerId)) {
      swipeStart.current = null;
      if (swipeRef.current) swipeRef.current.style.transform = "";
      return;
    }
    swipeStart.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    swiped.current = false;
    const grid = wideGrid();
    panStart.current = grid
      ? {
          left: grid.scrollLeft,
          atLeft: grid.scrollLeft <= 1,
          atRight: grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 1
        }
      : null;
  };
  const onSwipeMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    const element = swipeRef.current;
    if (!start || start.id !== event.pointerId || !element || pinching.current) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const grid = panStart.current ? wideGrid() : null;
      if (grid && panStart.current) {
        // Widened days: the finger or mouse drags the days (the hours column stays).
        grid.scrollLeft = panStart.current.left - dx;
        swiped.current = true;
      } else {
        element.style.transform = `translateX(${Math.max(-80, Math.min(80, dx / 3))}px)`;
      }
      // Keep getting the moves when the finger or mouse leaves the calendar.
      if (!element.hasPointerCapture(event.pointerId)) {
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // Not capturable (already released): the drag still works inside.
        }
      }
    }
  };
  const onSwipeEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (swipeRef.current) swipeRef.current.style.transform = "";
    if (!start || start.id !== event.pointerId || event.type === "pointercancel") return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const pan = panStart.current;
    panStart.current = null;
    if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      // Widened days: the week changes only for a swipe that starts at the edge.
      if (pan && !(dx < 0 ? pan.atRight : pan.atLeft)) return;
      swiped.current = true;
      movePeriodRef.current(dx < 0 ? 1 : -1);
      if (pan) showWeekEdge(dx < 0 ? 1 : -1);
    }
  };
  // The click that ends a drag must not open a free time or a booking.
  const onSwipeClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (swiped.current) {
      swiped.current = false;
      event.stopPropagation();
      event.preventDefault();
    }
  };

  useEffect(() => {
    const element = swipeRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      // Trackpad pinch (Chrome, Firefox) and Ctrl + mouse wheel: bigger / smaller.
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.01));
        const current = zoomRef.current;
        setZoom({ x: current.x * factor, y: current.y * factor });
        return;
      }
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      // Sideways: ours (this also stops the browser's "back" gesture).
      event.preventDefault();
      // Widened days: scroll them; at the edge, a new sideways scroll after a short pause changes the week.
      const grid = wideGrid();
      if (grid) {
        const canScroll =
          event.deltaX > 0 ? grid.scrollLeft < grid.scrollWidth - grid.clientWidth - 1 : grid.scrollLeft > 1;
        if (canScroll) {
          grid.scrollLeft += event.deltaX;
          wheelSum.current = 0;
          wheelLock.current = Date.now() + 450;
          return;
        }
      }
      if (Date.now() < wheelLock.current) {
        // Still the same scroll (inertia): wait for a pause before the week changes.
        if (grid) wheelLock.current = Date.now() + 450;
        return;
      }
      wheelSum.current += event.deltaX;
      if (Math.abs(wheelSum.current) >= 120) {
        movePeriodRef.current(wheelSum.current > 0 ? 1 : -1);
        if (grid) showWeekEdge(wheelSum.current > 0 ? 1 : -1);
        wheelSum.current = 0;
        wheelLock.current = Date.now() + 700;
      }
    };

    // Two fingers: spreading them sideways widens the days, up and down makes
    // the hours taller; pinching makes them smaller again.
    let pinch: { dx: number; dy: number; zoom: CalendarZoom } | null = null;
    let frame = 0;
    let pending: CalendarZoom | null = null;
    const apart = (event: TouchEvent) => ({
      dx: Math.abs(event.touches[0].clientX - event.touches[1].clientX),
      dy: Math.abs(event.touches[0].clientY - event.touches[1].clientY)
    });
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      event.preventDefault();
      pinching.current = true;
      swipeStart.current = null;
      element.style.transform = "";
      pinch = { ...apart(event), zoom: zoomRef.current };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!pinch || event.touches.length < 2) return;
      event.preventDefault();
      const now = apart(event);
      pending = {
        x: pinch.dx > 40 ? (pinch.zoom.x * now.dx) / pinch.dx : pinch.zoom.x,
        y: pinch.dy > 40 ? (pinch.zoom.y * now.dy) / pinch.dy : pinch.zoom.y
      };
      if (!frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          if (pending) setZoom(pending);
        });
      }
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinch = null;
      if (event.touches.length === 0 && pinching.current) {
        // The taps of a zoom must not open a free time or a booking.
        swiped.current = true;
        window.setTimeout(() => {
          pinching.current = false;
          swiped.current = false;
        }, 300);
      }
    };
    // Safari on a Mac trackpad: pinch arrives as gesture events.
    let gestureZoom: CalendarZoom | null = null;
    const onGestureStart = (event: Event) => {
      event.preventDefault();
      gestureZoom = pinch ? null : zoomRef.current;
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      const scale = (event as Event & { scale?: number }).scale ?? 1;
      if (gestureZoom && !pinch) setZoom({ x: gestureZoom.x * scale, y: gestureZoom.y * scale });
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("touchstart", onTouchStart, { passive: false });
    element.addEventListener("touchmove", onTouchMove, { passive: false });
    element.addEventListener("touchend", onTouchEnd);
    element.addEventListener("touchcancel", onTouchEnd);
    element.addEventListener("gesturestart", onGestureStart);
    element.addEventListener("gesturechange", onGestureChange);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("touchstart", onTouchStart);
      element.removeEventListener("touchmove", onTouchMove);
      element.removeEventListener("touchend", onTouchEnd);
      element.removeEventListener("touchcancel", onTouchEnd);
      element.removeEventListener("gesturestart", onGestureStart);
      element.removeEventListener("gesturechange", onGestureChange);
    };
  }, [loading, setZoom, wideGrid, showWeekEdge]);

  const handleSelectDay = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setDayDrawerOpen(true);
  };

  const runAction = async (
    bookingId: string,
    action: BookingDetailsAction,
    extra = {}
  ) => {
    setLoadingAction(`${bookingId}:${action}`);
    setNotice(null);
    let ok = false;
    try {
      const response = await adminFetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, action, ...extra })
      });
      const data = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }

      setNotice({
        type: data.warnings?.length ? "error" : "success",
        text: data.warnings?.length
          ? data.warnings.join(", ")
          : action === "setChannel"
            ? t.channels.saved
            : t.common.saved
      });
      // A channel or procedures change keeps the drawer open on the updated booking.
      ok = true;
      setSelectedBooking(
        (action === "setChannel" || action === "updateDetails" || action === "nameCheck") && data.booking ? data.booking : null
      );
      await loadBookings();
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    } finally {
      setLoadingAction("");
    }
    return ok;
  };

  const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const repeatVisit = (booking: Booking) => {
    const next = new Date(`${booking.date}T00:00:00`);
    next.setDate(next.getDate() + 7);
    setMenuBooking(null);
    setManualBookingClientId(booking.clientId);
    setManualBookingTime(booking.startTime);
    setRepeatOf({
      clientId: booking.clientId,
      fullName: `${booking.firstName} ${booking.lastName}`.trim(),
      phone: booking.phone,
      serviceIds: booking.selectedServiceIds,
      duration: Math.max(15, minutesOf(booking.endTime) - minutesOf(booking.startTime)),
      // A week later at the same time; the doctor changes it in the window.
      date: toDateKey(next),
      startTime: booking.startTime
    });
    setManualBookingOpen(true);
  };
  const moveVisit = async (booking: Booking, date: string, startTime: string, endTime: string) => {
    if (await runAction(booking.id, "changeDateTime", { slot: { date, startTime, endTime } })) setMenuBooking(null);
  };
  const deleteVisit = async (booking: Booking, finished: boolean) => {
    if (await runAction(booking.id, finished ? "hideFromCalendar" : "cancel")) setMenuBooking(null);
  };

  const openAddChoice = (dateKey = selectedDateKey, startTime?: string) => {
    setSelectedDateKey(dateKey);
    setAddChoice({ dateKey, startTime });
  };

  const chooseClientBooking = () => {
    if (!addChoice) return;
    setManualBookingClientId(undefined);
    setRepeatOf(null);
    setManualBookingTime(addChoice.startTime);
    setManualBookingOpen(true);
    setAddChoice(null);
  };

  const choosePersonalEvent = () => {
    if (!addChoice) return;
    setNoteDraft({ date: addChoice.dateKey, startTime: addChoice.startTime, text: "" });
    setAddChoice(null);
  };

  const weekDays = getWeekDays(visibleDate);
  // From 2020 (the oldest history) to two years ahead.
  const calendarYears = Array.from(
    { length: Math.max(new Date().getFullYear(), visibleDate.getFullYear()) + 2 - 2020 + 1 },
    (_, index) => 2020 + index
  );
  const periodTitle =
    viewMode === "month"
      ? formatMonth(visibleDate, language)
      : viewMode === "week"
        ? `${formatCompactDate(weekDays[0], language)} – ${formatCompactDate(weekDays[6], language)}`
        : formatDateTitle(visibleDate, language);

  return (
    <>
      <section className="rounded-[2rem] border border-champagne/70 bg-white/88 p-4 shadow-premium sm:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          {/* The page title already says it on a phone. */}
          <div className="hidden sm:block">
            <div className="inline-flex items-center gap-2 rounded-full bg-pearl px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-graphite/60">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t.calendar.beautyCrm}
            </div>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">
              {t.calendar.bookingCalendar}
            </h2>
            <p className="mt-2 hidden max-w-2xl text-sm leading-6 text-graphite/70 sm:block">
              {t.calendar.subtitle}
            </p>
          </div>

        </div>

        <div className="mt-3 grid gap-3 sm:mt-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex w-full min-w-0 items-center justify-between rounded-3xl border border-champagne/70 bg-porcelain p-2 shadow-sm">
            <button
              type="button"
              onClick={() => movePeriod(-1)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl text-graphite transition hover:bg-pearl"
              aria-label={t.calendar.previousPeriod}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            {/* Year, then the months (Aren, Jan 2027): jump to any month, past or future, in the month view. */}
            <div className="min-w-0 flex-1 px-1 text-center">
              <select
                value={visibleDate.getFullYear()}
                onChange={(event) => jumpToMonth(Number(event.target.value), visibleDate.getMonth())}
                className="mx-auto block rounded-xl border border-champagne/70 bg-white px-3 py-1 text-lg font-semibold text-ink"
                aria-label={t.calendar.year}
                data-testid="calendar-year"
              >
                {calendarYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <select
                value={visibleDate.getMonth()}
                onChange={(event) => jumpToMonth(visibleDate.getFullYear(), Number(event.target.value))}
                className="mx-auto mt-2 block rounded-xl border border-champagne/70 bg-white px-3 py-1 text-base font-semibold text-ink"
                aria-label={t.calendar.month}
                data-testid="calendar-month"
              >
                {Array.from({ length: 12 }, (_, month) => (
                  <option key={month} value={month}>
                    {formatMonthName(month, language)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs font-semibold text-graphite/55" data-testid="calendar-period-title">
                {periodTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => movePeriod(1)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl text-graphite transition hover:bg-pearl"
              aria-label={t.calendar.nextPeriod}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink disabled:opacity-70"
              data-testid="calendar-refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading || refreshing ? "animate-spin" : ""}`} />
              {t.calendar.refresh}
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-2 rounded-3xl bg-pearl p-1">
          {viewModes.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              aria-pressed={viewMode === mode}
              data-testid={`calendar-view-${mode}`}
              className={`min-h-11 flex-1 rounded-2xl px-3 text-sm font-semibold transition ${
                viewMode === mode ? "bg-white text-ink shadow-sm" : "text-graphite/60"
              }`}
            >
              {t.calendar[mode]}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold" data-testid="google-sync-status">
          <span
            className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 ${
              !googleSync?.configured
                ? "border-champagne/70 bg-pearl text-graphite/60"
                : googleSync.lastErrorAt && (!googleSync.lastSyncAt || googleSync.lastErrorAt > googleSync.lastSyncAt)
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-sky-200 bg-sky-50 text-sky-900"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" aria-hidden="true" />
            {!googleSync?.configured
              ? t.calendar.googleNotConfigured
              : googleSync.lastErrorAt && (!googleSync.lastSyncAt || googleSync.lastErrorAt > googleSync.lastSyncAt)
                ? t.calendar.googleSyncFailed.replace("{time}", formatSyncTime(googleSync.lastErrorAt))
                : googleSync.lastSyncAt
                  ? t.calendar.googleSyncedAt.replace("{time}", formatSyncTime(googleSync.lastSyncAt))
                  : t.calendar.googleNeverSynced}
          </span>
          {googleSync?.configured ? (
            <button
              type="button"
              onClick={() => void syncGoogleNow()}
              disabled={googleSyncing}
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-sky-200 bg-white px-3 py-1 text-sky-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${googleSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
              {t.calendar.googleSyncNow}
            </button>
          ) : null}
        </div>

      </section>

      {notice ? (
        <p className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
          notice.type === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-800"
        }`}>
          {notice.text}
        </p>
      ) : null}

      <section className="-mx-3 overflow-hidden rounded-[2rem] border border-champagne/70 bg-white/72 p-3 shadow-premium sm:mx-0 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="flex items-center gap-2 text-xs font-semibold text-graphite/70" data-testid="calendar-personal-legend">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#c9d4ff] text-[#1e1b3a] [background:linear-gradient(180deg,#ffffff,#e6eafc)] shadow-[0_0_6px_rgba(70,110,255,0.6)]" aria-hidden="true">
              <UserRound className="h-3 w-3" />
            </span>
            {t.calendar.addPersonalEvent}
          </p>
          {viewMode !== "month" ? (
            <div className="flex items-center gap-1" title={t.calendar.zoomHint} data-testid="calendar-zoom-controls">
              {([
                ["shorter", t.calendar.zoomShorter, ChevronsDownUp, { ...zoom, y: zoom.y / 1.25 }],
                ["taller", t.calendar.zoomTaller, ChevronsUpDown, { ...zoom, y: zoom.y * 1.25 }],
                ["narrower", t.calendar.zoomNarrower, ChevronsRightLeft, { ...zoom, x: zoom.x / 1.25 }],
                ["wider", t.calendar.zoomWider, ChevronsLeftRight, { ...zoom, x: zoom.x * 1.25 }]
              ] as const).map(([key, label, Icon, next]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setZoom(next)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-champagne/70 bg-white text-graphite transition hover:bg-pearl"
                  aria-label={label}
                  title={`${label} · ${t.calendar.zoomHint}`}
                  data-testid={`calendar-zoom-${key}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              ))}
              {zoom.x !== 1 || zoom.y !== 1 ? (
                <button
                  type="button"
                  onClick={() => setZoom(NORMAL_ZOOM)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-champagne/70 bg-white px-2 text-xs font-semibold text-graphite transition hover:bg-pearl"
                  title={t.calendar.zoomReset}
                  data-testid="calendar-zoom-reset"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.calendar.zoomReset}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div
          ref={swipeRef}
          className="touch-pan-y select-none transition-transform duration-150"
          onPointerDown={onSwipeDown}
          onPointerMove={onSwipeMove}
          onPointerUp={onSwipeEnd}
          onPointerCancel={onSwipeEnd}
          onClickCapture={onSwipeClickCapture}
          data-testid="calendar-swipe-area"
        >
        {loading ? (
          <div className="grid min-h-80 place-items-center rounded-[2rem] bg-porcelain text-sm font-semibold text-graphite/60">
            {t.common.loading}
          </div>
        ) : viewMode === "month" ? (
          <CalendarMonthView
            viewMode={viewMode}
            visibleDate={visibleDate}
            bookingsByDate={bookingsByDate}
            freeCountByDate={freeCountByDate}
            googleCountByDate={googleCountByDate}
            dayInfoByDate={dayInfoByDate}
            selectedDateKey={selectedDateKey}
            onSelectDay={handleSelectDay}
          />
        ) : (
          <CalendarTimeGrid
            days={viewMode === "week" ? weekDays : [visibleDate]}
            bookingsByDate={bookingsByDate}
            scheduleByDate={scheduleByDate}
            selectedDateKey={selectedDateKey}
            onSelectBooking={(booking) => setSelectedBooking(booking)}
            onBookingMenu={(booking) => setMenuBooking(booking)}
            onSelectFreeSlot={(dateKey, startTime) => openAddChoice(dateKey, startTime)}
            onSelectDay={openDaySettings}
            onSelectNote={(dateKey, note) => setNoteDraft({ ...note, date: dateKey })}
            onSelectGoogleEvent={(dateKey, event) => setGoogleDraft({ ...event, date: dateKey })}
            onPersonalMenu={setPersonalMenu}
            zoom={zoom}
          />
        )}
        </div>
      </section>

      <CalendarSummary
        bookings={bookings.filter((booking) => inSummaryRange(booking.date))}
        schedule={schedule.filter((day) => inSummaryRange(day.date))}
      />

      <DayBookingsDrawer
        isOpen={dayDrawerOpen}
        dateKey={selectedDateKey}
        bookings={selectedDayBookings}
        schedule={scheduleByDate[selectedDateKey]}
        onClose={() => setDayDrawerOpen(false)}
        onSelectBooking={(booking) => setSelectedBooking(booking)}
        onAddBooking={(dateKey) => {
          setDayDrawerOpen(false);
          openAddChoice(dateKey);
        }}
        onDayHours={() => {
          setDayDrawerOpen(false);
          setDayHoursOpen(true);
        }}
      />

      <BookingDetailsDrawer
        booking={selectedBooking}
        loadingAction={loadingAction}
        services={services}
        onClose={() => setSelectedBooking(null)}
        onRunAction={runAction}
      />

      {addChoice ? (
        <AddChoiceModal
          dateKey={addChoice.dateKey}
          startTime={addChoice.startTime}
          onClose={() => setAddChoice(null)}
          onChooseBooking={chooseClientBooking}
          onChooseEvent={choosePersonalEvent}
        />
      ) : null}

      {googleDraft ? (
        <GoogleEventModal
          event={googleDraft}
          onClose={() => setGoogleDraft(null)}
          onSaved={(text) => {
            setGoogleDraft(null);
            setNotice({ type: "success", text });
            void loadBookings();
          }}
        />
      ) : null}

      {noteDraft ? (
        <CalendarNoteModal
          note={noteDraft}
          onClose={() => setNoteDraft(null)}
          onSaved={(text) => {
            setNoteDraft(null);
            setNotice({ type: "success", text });
            void loadBookings();
          }}
        />
      ) : null}

      {dayHoursOpen ? (
        <DayHoursModal
          dateKey={selectedDateKey}
          schedule={scheduleByDate[selectedDateKey]}
          onClose={() => setDayHoursOpen(false)}
          onSaved={(text) => {
            setDayHoursOpen(false);
            setNotice({ type: "success", text });
            void loadBookings();
          }}
        />
      ) : null}

      {personalMenu ? (
        <PersonalEventMenu
          target={personalMenu}
          onClose={() => setPersonalMenu(null)}
          onDone={(text) => {
            setPersonalMenu(null);
            setNotice({ type: "success", text });
            void loadBookings();
          }}
        />
      ) : null}

      {menuBooking ? (
        <BookingActionMenu
          booking={menuBooking}
          busy={loadingAction.startsWith(`${menuBooking.id}:`)}
          onClose={() => setMenuBooking(null)}
          onRepeat={repeatVisit}
          onMove={(booking, date, startTime, endTime) => void moveVisit(booking, date, startTime, endTime)}
          onDelete={(booking, finished) => void deleteVisit(booking, finished)}
        />
      ) : null}

      <ManualBookingModal
        open={manualBookingOpen}
        initialClientId={manualBookingClientId}
        initialDate={repeatOf?.date ?? selectedDateKey}
        initialStartTime={manualBookingTime}
        initialServiceIds={repeatOf?.serviceIds}
        initialDurationMinutes={repeatOf?.duration}
        initialFullName={repeatOf && !repeatOf.clientId ? repeatOf.fullName : undefined}
        initialPhone={repeatOf && !repeatOf.clientId ? repeatOf.phone : undefined}
        onClose={() => {
          setManualBookingOpen(false);
          setRepeatOf(null);
        }}
        onSaved={() => {
          setNotice({ type: "success", text: t.common.saved });
          void loadBookings();
        }}
      />
    </>
  );
}
