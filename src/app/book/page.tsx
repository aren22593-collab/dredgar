"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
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
type Step = 1 | 2 | 3 | 4;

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

const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-clinic disabled:cursor-not-allowed disabled:opacity-45";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white/80 px-5 py-3 text-sm font-semibold text-ink transition hover:border-ink/35";

/** The step's own bar at the bottom: "Back" and "Continue" (fixed on a phone). */
function StepBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-champagne/60 bg-porcelain/94 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_36px_rgba(32,28,26,0.12)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-end gap-3 sm:px-2 lg:px-4">{children}</div>
    </div>
  );
}

/**
 * The booking page: one step per screen, in the site's own style.
 * 1. The day (a whole-month calendar, months ahead).
 * 2. The treatments (the site's treatment cards).
 * 3. That day's free times for them, or the nearest free times.
 * 4. Name, phone, channel and consents.
 * The phone's back button goes one step back.
 */
export default function BookPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData, loaded } = usePublicSiteData();
  const t = translations[language];
  const b = t.bookingPage;

  const [step, setStep] = useState<Step>(1);
  const [done, setDone] = useState<{ telegramLinkSentBySms: boolean } | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [overview, setOverview] = useState<Availability | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [isFindingSlots, setIsFindingSlots] = useState(false);
  const [slotTaken, setSlotTaken] = useState(false);
  const requestRef = useRef(0);

  const today = loaded ? (siteData.today ?? localToday()) : "";
  const horizonDays = bookingHorizonDaysOf(siteData.settings.bookingHorizonDays);
  const lastDate = today ? addDays(today, horizonDays - 1) : "";

  const activeServices = useMemo(() => siteData.services.filter((service) => service.active), [siteData.services]);
  const selectedCount = activeServices.filter((service) => selectedServiceIds.includes(service.id)).length;

  // The calendar: how free each day is, measured with the shortest treatment.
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

  // Each step is its own screen in the browser history: the phone's back button goes one step back.
  useEffect(() => {
    if (window.location.search.includes("step=")) {
      window.history.replaceState(null, "", "/book");
    }
    const onPopState = (event: PopStateEvent) => {
      const previous = (event.state as { bookStep?: Step } | null)?.bookStep ?? 1;
      setStep(previous);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadTimes = useCallback(
    async (serviceIds: string[]) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      if (!today || !serviceIds.length) {
        setAvailability(null);
        setIsFindingSlots(false);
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

  const goTo = (next: Step) => {
    if (next === 3) {
      void loadTimes(selectedServiceIds);
    }
    window.history.pushState({ bookStep: next }, "", `/book?step=${next}`);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  const goBack = () => window.history.back();

  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((current) =>
      current.includes(serviceId) ? current.filter((id) => id !== serviceId) : [...current, serviceId]
    );
    setSelectedSlot(null);
  };

  const isWorkingDay = useCallback(
    (date: string) => Boolean(workingHoursForDate(siteData, date)?.enabled),
    [siteData]
  );
  const overviewCounts = useMemo(() => freeTimesPerDay(overview?.slots ?? []), [overview]);
  const overviewDayInfo = useCallback(
    (date: string): CalendarDayInfo => {
      if (!isWorkingDay(date)) return { status: "off", disabled: true };
      if (!overview) return { status: "unknown", disabled: false };
      // A full day stays clickable: the nearest free times are offered for it.
      return { status: dayLoadOf(overviewCounts.get(date) ?? 0), disabled: false };
    },
    [isWorkingDay, overview, overviewCounts]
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

  const restart = () => {
    requestRef.current += 1;
    setDone(null);
    setSelectedServiceIds([]);
    setSelectedDate(null);
    setSelectedSlot(null);
    setAvailability(null);
    setIsFindingSlots(false);
    setSlotTaken(false);
    window.history.replaceState(null, "", "/book");
    setStep(1);
    window.scrollTo({ top: 0 });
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
      <div className="pb-28">
        {!done ? (
          <nav className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 lg:px-8" aria-label={b.title} data-testid="book-steps">
            <ol className="grid grid-cols-4 gap-2">
              {b.stepNames.map((title, index) => {
                const number = (index + 1) as Step;
                const current = number === step;
                const passed = number < step;
                return (
                  <li key={number} className="min-w-0">
                    <span className={`block h-1.5 rounded-full ${passed || current ? "bg-ink" : "bg-champagne/60"}`} />
                    <span
                      className={`mt-2 block truncate text-xs font-semibold ${current ? "text-ink" : "text-graphite/55"}`}
                      aria-current={current ? "step" : undefined}
                    >
                      {title}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-sm font-semibold text-sage" data-testid="book-step">
              {b.stepOf} {step} / 4
            </p>
          </nav>
        ) : null}

        {done ? (
          <section className="mx-auto w-full max-w-2xl px-4 py-12 text-center sm:px-6" data-testid="booking-success">
            <CheckCircle2 className="mx-auto h-16 w-16 text-sage" aria-hidden="true" />
            <h2 className="mt-4 text-3xl font-semibold text-ink sm:text-4xl">{b.successTitle}</h2>
            <p className="mt-3 text-base leading-7 text-graphite/80">{t.booking.success}</p>
            {done.telegramLinkSentBySms ? (
              <p className="mt-3 text-sm leading-6 text-graphite/75" data-testid="booking-telegram-link-sms">
                {t.booking.telegramLinkSentBySms}
              </p>
            ) : null}
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/" className={primaryButton}>
                {b.toHome}
              </Link>
              <button type="button" onClick={restart} className={secondaryButton}>
                {b.again}
              </button>
            </div>
          </section>
        ) : null}

        {!done && step === 1 ? (
          <section id="day" className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8" data-testid="booking-day-section">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-semibold text-ink sm:text-4xl">{b.dayTitle}</h2>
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
                    onSelect={(date) => {
                      setSelectedDate(date);
                      setSelectedSlot(null);
                    }}
                    dayInfo={overviewDayInfo}
                    testIdPrefix="book-day-"
                    name="overview"
                    labels={{ prev: b.prevMonth, next: b.nextMonth }}
                  />
                ) : (
                  <div className="h-80 animate-pulse rounded-2xl bg-pearl" />
                )}
                <p className="mt-3 min-h-6 text-sm font-semibold text-ink" data-testid="book-preferred">
                  {selectedDate ? `${b.preferredDay}: ${formatLongDate(selectedDate, language)}` : ""}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {!done && step === 2 ? (
          <Services
            language={language}
            services={siteData.services}
            categories={siteData.settings.serviceCategories}
            selectedServiceIds={selectedServiceIds}
            isFindingSlots={isFindingSlots}
            onToggleService={toggleService}
            onFindSlots={() => goTo(3)}
          />
        ) : null}

        {!done && (step === 3 || step === 4) ? (
          <section className="mx-auto w-full max-w-3xl px-4 pt-6 sm:px-6 lg:px-8">
            <BookingForm
              part={step === 3 ? "time" : "details"}
              language={language}
              services={siteData.services}
              telegramAvailable={siteData.telegramAvailable === true}
              selectedServiceIds={selectedServiceIds}
              nearest={nearest}
              recommendedKey={recommendedKey}
              noTimesAtAll={Boolean(availability && !availability.slots.length)}
              slotTakenNotice={slotTaken}
              onChangeDay={() => goTo(1)}
              onChangeServices={() => goTo(2)}
              availability={availability ? { totalDurationMinutes: 0, totalPrice: 0, ...availability } : null}
              isFindingSlots={isFindingSlots}
              selectedDate={selectedDate}
              selectedSlot={selectedSlot}
              onSelectDate={(date) => setSelectedDate(date)}
              onSelectSlot={(slot) => {
                setSelectedSlot(slot);
                setSlotTaken(false);
              }}
              onBookingSent={(result) => {
                setDone(result);
                window.history.replaceState(null, "", "/book");
                window.scrollTo({ top: 0 });
              }}
              onSlotTaken={() => {
                setSlotTaken(true);
                setSelectedSlot(null);
                window.history.replaceState({ bookStep: 3 }, "", "/book?step=3");
                setStep(3);
                void loadTimes(selectedServiceIds);
                window.scrollTo({ top: 0 });
              }}
            />
          </section>
        ) : null}
      </div>

      {!done ? (
        <StepBar>
          {step > 1 ? (
            <button type="button" onClick={goBack} className={secondaryButton} data-testid="book-back">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {b.back}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSelectedDate(null);
                goTo(2);
              }}
              disabled={!today}
              className={secondaryButton}
              data-testid="book-skip-day"
            >
              {b.skipDay}
            </button>
          )}
          {step < 4 ? (
            <button
              type="button"
              onClick={() => goTo((step + 1) as Step)}
              disabled={
                (step === 1 && !selectedDate) || (step === 2 && (!selectedCount || !today)) || (step === 3 && !selectedSlot)
              }
              className={`${primaryButton} flex-1 sm:flex-none`}
              data-testid="book-next"
            >
              {step === 2 && selectedCount ? `${b.next} · ${selectedCount}` : b.next}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </StepBar>
      ) : null}
    </SitePage>
  );
}
