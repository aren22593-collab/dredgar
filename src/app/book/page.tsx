"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck2, ChevronDown } from "lucide-react";
import BookingForm from "@/components/BookingForm";
import Services from "@/components/Services";
import SitePage from "@/components/SitePage";
import MonthCalendar, { type CalendarDayInfo } from "@/components/booking/MonthCalendar";
import { translations } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { formatLongDate } from "@/lib/i18n/formatDate";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";
import { workingHoursForDate } from "@/lib/availability/dayHours";
import { bookingHorizonDaysOf } from "@/lib/availability/horizon";
import { addDays } from "@/lib/availability/time";
import { dayLoadOf, freeTimesPerDay, slotKey, suggestSlots } from "@/lib/availability/suggestSlots";
import type { AvailabilityResponse } from "@/types/booking";
import type { TimeSlot } from "@/types/domain";

type Availability = { slots: TimeSlot[]; snugSlots: string[] };

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

async function fetchAvailability(serviceIds: string[], dateFrom: string, days: number): Promise<Availability> {
  const response = await fetch("/api/availability", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ selectedServiceIds: serviceIds, dateFrom, daysAhead: days, limit: 2000 })
  });
  if (!response.ok) {
    throw new Error("Availability failed");
  }
  const data = (await response.json()) as AvailabilityResponse;
  return { slots: data.slots ?? [], snugSlots: data.snugSlots ?? [] };
}

/**
 * The booking page: one page that scrolls, in the site's own style.
 * The calendar (which day suits the client; months ahead), the treatments,
 * then the booking form: the choice so far, suggested times, the same
 * calendar to change the day, the free times of that day, the details.
 */
export default function BookPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData, loaded } = usePublicSiteData();
  const t = translations[language];
  const b = t.bookingPage;

  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [overview, setOverview] = useState<Availability | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [isFindingSlots, setIsFindingSlots] = useState(false);
  const [bookingInView, setBookingInView] = useState(false);
  const bookingRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);

  const today = loaded ? (siteData.today ?? localToday()) : "";
  const horizonDays = bookingHorizonDaysOf(siteData.settings.bookingHorizonDays);
  const lastDate = today ? addDays(today, horizonDays - 1) : "";

  const activeServices = useMemo(() => siteData.services.filter((service) => service.active), [siteData.services]);
  const selectedCount = activeServices.filter((service) => selectedServiceIds.includes(service.id)).length;

  // The top calendar: how free each day is, measured with the shortest treatment.
  useEffect(() => {
    if (!today || !activeServices.length) {
      return;
    }
    const shortest = [...activeServices].sort((a, c) => a.durationMinutes - c.durationMinutes)[0];
    let active = true;
    fetchAvailability([shortest.id], today, horizonDays)
      .then((result) => {
        if (active) setOverview(result);
      })
      .catch(() => {
        if (active) setOverview({ slots: [], snugSlots: [] });
      });
    return () => {
      active = false;
    };
  }, [today, activeServices, horizonDays]);

  // The phone's bottom bar is hidden while the booking form is on screen.
  useEffect(() => {
    const target = bookingRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setBookingInView(entry.isIntersecting));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const loadTimes = useCallback(
    async (serviceIds: string[]) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      if (!today || !serviceIds.length) {
        setAvailability(null);
        setIsFindingSlots(false);
        setSelectedSlot(null);
        return;
      }
      setIsFindingSlots(true);
      setAvailability(null);
      try {
        const result = await fetchAvailability(serviceIds, today, horizonDays);
        if (requestRef.current !== requestId) return;
        setAvailability(result);
        setSelectedSlot((current) =>
          current && result.slots.some((slot) => slot.date === current.date && slot.startTime === current.startTime)
            ? current
            : null
        );
      } catch {
        if (requestRef.current === requestId) setAvailability({ slots: [], snugSlots: [] });
      } finally {
        if (requestRef.current === requestId) setIsFindingSlots(false);
      }
    },
    [today, horizonDays]
  );

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // A treatment chosen: its free times for the chosen day (or the nearest ones) come right away.
  const toggleService = (serviceId: string) => {
    const adding = !selectedServiceIds.includes(serviceId);
    const next = adding ? [...selectedServiceIds, serviceId] : selectedServiceIds.filter((id) => id !== serviceId);
    setSelectedServiceIds(next);
    void loadTimes(next);
    if (adding) {
      window.setTimeout(() => scrollTo("booking-times"), 120);
    }
  };

  // A day chosen: the treatments come next (or, once chosen, that day's times).
  const chooseDay = (date: string) => {
    setSelectedDate(date);
    setSelectedSlot((current) => (current?.date === date ? current : null));
    window.setTimeout(() => scrollTo(selectedServiceIds.length ? "booking-times" : "services"), 120);
  };

  const isWorkingDay = useCallback(
    (date: string) => Boolean(workingHoursForDate(siteData, date)?.enabled),
    [siteData]
  );
  const overviewCounts = useMemo(() => freeTimesPerDay(overview?.slots ?? []), [overview]);
  const freeTimes = useMemo(() => (availability ? freeTimesPerDay(availability.slots) : null), [availability]);
  // The dots show the chosen treatments' free time once there is one, else any free time.
  const overviewDayInfo = useCallback(
    (date: string): CalendarDayInfo => {
      if (!isWorkingDay(date)) return { status: "off", disabled: true };
      const counts = freeTimes ?? (overview ? overviewCounts : null);
      if (!counts) return { status: "unknown", disabled: false };
      const load = dayLoadOf(counts.get(date) ?? 0);
      // A full day stays clickable: the nearest free times are offered for it.
      return { status: load, disabled: false };
    },
    [isWorkingDay, overview, overviewCounts, freeTimes]
  );

  // The nearest free days to the chosen one (or the soonest), one good time each.
  const nearest = useMemo(
    () =>
      availability && today
        ? suggestSlots(availability.slots, { snugSlots: availability.snugSlots, preferredDate: selectedDate, today, limit: 4 })
        : [],
    [availability, selectedDate, today]
  );
  // The chosen day's time that leaves the doctor no gap.
  const recommendedKey = useMemo(() => {
    if (!availability || !selectedDate || !today) return null;
    const daySlots = availability.slots.filter((slot) => slot.date === selectedDate);
    const best = suggestSlots(daySlots, { snugSlots: availability.snugSlots, preferredDate: selectedDate, today, limit: 1 })[0];
    return best ? slotKey(best.slot) : null;
  }, [availability, selectedDate, today]);

  const resetBookingFlow = () => {
    requestRef.current += 1;
    setSelectedServiceIds([]);
    setSelectedDate(null);
    setSelectedSlot(null);
    setAvailability(null);
    setIsFindingSlots(false);
  };

  return (
    <SitePage
      language={language}
      settings={siteData.settings}
      title={b.title}
      subtitle={b.subtitle}
      onLanguageChange={setLanguage}
      showBookBar={false}
    >
      <section id="day" className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6 lg:px-8 lg:pt-16" data-testid="booking-day-section">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-sage">{b.dayLabel}</p>
            <h2 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">{b.dayTitle}</h2>
            <p className="mt-3 text-base leading-7 text-graphite/80">{b.dayHint}</p>
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-graphite/75">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sage" />{b.legendFree}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-champagne" />{b.legendFew}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blush" />{b.legendFull}</span>
              <span className="inline-flex items-center gap-1.5 line-through decoration-graphite/40">{b.legendOff}</span>
            </div>
          </div>
          <div className="min-w-0 rounded-3xl border border-champagne/60 bg-white/72 p-3 shadow-soft sm:p-4">
            {today ? (
              <MonthCalendar
                language={language}
                firstDate={today}
                lastDate={lastDate}
                selected={selectedDate}
                onSelect={chooseDay}
                dayInfo={overviewDayInfo}
                testIdPrefix="book-day-"
                name="overview"
                labels={{ prev: b.prevMonth, next: b.nextMonth }}
              />
            ) : (
              <div className="h-80 animate-pulse rounded-2xl bg-pearl" />
            )}
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="min-h-6 text-sm font-semibold text-ink" data-testid="book-preferred">
                {selectedDate ? `${b.preferredDay}: ${formatLongDate(selectedDate, language)}` : ""}
              </p>
              <button
                type="button"
                onClick={() => scrollTo("services")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-clinic"
                data-testid="book-to-services"
              >
                {b.toServices}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <Services
        language={language}
        services={siteData.services}
        selectedServiceIds={selectedServiceIds}
        isFindingSlots={isFindingSlots}
        onToggleService={toggleService}
        onFindSlots={() => window.setTimeout(() => scrollTo("booking-times"), 80)}
      />

      <div ref={bookingRef}>
        <BookingForm
          language={language}
          services={siteData.services}
          telegramAvailable={siteData.telegramAvailable === true}
          selectedServiceIds={selectedServiceIds}
          nearest={nearest}
          recommendedKey={recommendedKey}
          noTimesAtAll={Boolean(availability && !availability.slots.length)}
          onChangeDay={() => scrollTo("day")}
          availability={availability ? { totalDurationMinutes: 0, totalPrice: 0, ...availability } : null}
          isFindingSlots={isFindingSlots}
          selectedDate={selectedDate}
          selectedSlot={selectedSlot}
          onSelectDate={(date) => {
            setSelectedDate(date);
            setSelectedSlot((current) => (current?.date === date ? current : null));
          }}
          onSelectSlot={setSelectedSlot}
          onBookingSent={resetBookingFlow}
          onSlotTaken={() => void loadTimes(selectedServiceIds)}
        />
      </div>

      {/* On a phone, once treatments are chosen, a bar leads down to the times (as on the old home page). */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 md:hidden ${
          selectedCount && !bookingInView ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
        inert={!(selectedCount && !bookingInView)}
      >
        <div className="border-t border-champagne/60 bg-porcelain/94 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_36px_rgba(32,28,26,0.12)] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => scrollTo("booking-times")}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-sm font-semibold text-white shadow-premium transition active:scale-[0.99]"
            data-testid="book-sticky"
          >
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            {t.services.findSlots} · {selectedCount}
          </button>
        </div>
      </div>
    </SitePage>
  );
}
