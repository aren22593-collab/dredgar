"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Star
} from "lucide-react";
import { categoryKeys, type CategoryKey, translations } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { formatLongDate, formatNumber, formatWeekdayDayMonth } from "@/lib/i18n/formatDate";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";
import { useDocumentTitle } from "@/lib/site/useDocumentTitle";
import { workingHoursForDate } from "@/lib/availability/dayHours";
import { addDays } from "@/lib/availability/time";
import {
  dayLoadOf,
  freeTimesPerDay,
  type PartOfDay,
  partOfDayOf,
  partsOfDay,
  slotKey,
  suggestSlots
} from "@/lib/availability/suggestSlots";
import type { AvailabilityResponse } from "@/types/booking";
import type { TimeSlot } from "@/types/domain";
import ClinicAddressLink from "../ClinicAddressLink";
import LanguageSwitcher from "../LanguageSwitcher";
import ContactStep from "./ContactStep";
import MonthCalendar, { type CalendarDayInfo } from "./MonthCalendar";

type Step = 1 | 2 | 3 | 4;

const MIN_HORIZON_DAYS = 7;
const MAX_SEARCH_DAYS = 60;

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

type Availability = { slots: TimeSlot[]; snugSlots: string[] };

function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-champagne/60 bg-porcelain/95 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_36px_rgba(32,28,26,0.12)] backdrop-blur-xl">
      <div className="mx-auto grid w-full max-w-md gap-2 px-4">{children}</div>
    </div>
  );
}

function NextButton({ enabled, onClick, label }: { enabled: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!enabled}
      data-testid="book-next"
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-base font-semibold text-white shadow-premium transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
    >
      {label}
    </button>
  );
}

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
 * The booking page, made for a phone: one step per screen.
 * 1. The calendar: which day suits the client (or any day).
 * 2. The treatments.
 * 3. The choice so far, the times the program suggests (good for the client
 *    and for the doctor), the calendar again with the free times of a day.
 * 4. Name, phone, channel and consents.
 */
export default function BookingWizard() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData, loaded } = usePublicSiteData();
  const t = translations[language];
  const w = t.wizard;

  const [step, setStep] = useState<Step>(1);
  const [preferredDate, setPreferredDate] = useState<string | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [category, setCategory] = useState<CategoryKey>("all");
  const [query, setQuery] = useState("");
  const [partOfDay, setPartOfDay] = useState<PartOfDay>("any");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [overview, setOverview] = useState<Availability | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [slotTaken, setSlotTaken] = useState(false);
  const [done, setDone] = useState<{ telegramLinkSentBySms: boolean } | null>(null);
  const requestRef = useRef(0);

  const today = loaded ? (siteData.today ?? localToday()) : "";
  const horizonDays = Math.max(MIN_HORIZON_DAYS, siteData.settings.bookingHorizonDays || MIN_HORIZON_DAYS);
  const searchDays = Math.min(MAX_SEARCH_DAYS, horizonDays);
  const lastDate = today ? addDays(today, horizonDays - 1) : "";
  const clinicName = siteData.settings.clinic.name[language];

  useDocumentTitle(clinicName ? `${w.title} — ${clinicName}` : w.title);

  const activeServices = useMemo(() => siteData.services.filter((service) => service.active), [siteData.services]);
  const selectedServices = useMemo(
    () => activeServices.filter((service) => selectedServiceIds.includes(service.id)),
    [activeServices, selectedServiceIds]
  );
  const totalDuration = selectedServices.reduce((sum, service) => sum + service.durationMinutes, 0);
  const totalPrice = selectedServices.reduce((sum, service) => sum + service.price, 0);

  // Step 1: how free each day is, measured with the shortest treatment.
  useEffect(() => {
    if (!today || !activeServices.length) {
      return;
    }
    const shortest = [...activeServices].sort((a, b) => a.durationMinutes - b.durationMinutes)[0];
    let active = true;
    fetchAvailability([shortest.id], today, searchDays)
      .then((result) => {
        if (active) setOverview(result);
      })
      .catch(() => {
        if (active) setOverview({ slots: [], snugSlots: [] });
      });
    return () => {
      active = false;
    };
  }, [today, activeServices, searchDays]);

  // The phone's back button goes one step back instead of leaving the page.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const previous = (event.state as { bookStep?: Step } | null)?.bookStep ?? 1;
      setStep(previous);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadTimes = useCallback(
    async (serviceIds: string[], preferred: string | null) => {
      if (!today || !serviceIds.length) {
        return;
      }
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setLoadingTimes(true);
      setAvailability(null);
      setSelectedSlot(null);
      try {
        const result = await fetchAvailability(serviceIds, today, searchDays);
        if (requestRef.current !== requestId) return;
        setAvailability(result);
        const firstFree = preferred && result.slots.some((slot) => slot.date === preferred)
          ? preferred
          : (suggestSlots(result.slots, { snugSlots: result.snugSlots, preferredDate: preferred, today, limit: 1 })[0]?.slot
              .date ?? null);
        setSelectedDate(firstFree);
      } catch {
        if (requestRef.current === requestId) setAvailability({ slots: [], snugSlots: [] });
      } finally {
        if (requestRef.current === requestId) setLoadingTimes(false);
      }
    },
    [today, searchDays]
  );

  const goTo = (next: Step) => {
    window.history.pushState({ bookStep: next }, "");
    setStep(next);
    window.scrollTo({ top: 0 });
    if (next === 3) {
      setSlotTaken(false);
      void loadTimes(selectedServiceIds, preferredDate);
    }
  };

  const goBack = () => {
    if (step > 1) {
      window.history.back();
    }
  };

  const restart = () => {
    setDone(null);
    setPreferredDate(null);
    setSelectedServiceIds([]);
    setSelectedDate(null);
    setSelectedSlot(null);
    setAvailability(null);
    setPartOfDay("any");
    setStep(1);
    window.scrollTo({ top: 0 });
  };

  const overviewCounts = useMemo(() => freeTimesPerDay(overview?.slots ?? []), [overview]);
  const freeCounts = useMemo(() => freeTimesPerDay(availability?.slots ?? []), [availability]);

  const isWorkingDay = useCallback(
    (date: string) => Boolean(workingHoursForDate(siteData, date)?.enabled),
    [siteData]
  );

  const overviewDayInfo = useCallback(
    (date: string): CalendarDayInfo => {
      if (!isWorkingDay(date)) return { status: "off", disabled: true };
      if (!overview) return { status: "unknown", disabled: false };
      const load = dayLoadOf(overviewCounts.get(date) ?? 0);
      return { status: load, disabled: load === "full" };
    },
    [isWorkingDay, overview, overviewCounts]
  );

  const timesDayInfo = useCallback(
    (date: string): CalendarDayInfo => {
      if (!isWorkingDay(date)) return { status: "off", disabled: true };
      if (!availability) return { status: "unknown", disabled: true };
      const load = dayLoadOf(freeCounts.get(date) ?? 0);
      return { status: load, disabled: load === "full" };
    },
    [isWorkingDay, availability, freeCounts]
  );

  const suggestions = useMemo(
    () =>
      availability && today
        ? suggestSlots(availability.slots, { snugSlots: availability.snugSlots, preferredDate, partOfDay, today })
        : [],
    [availability, preferredDate, partOfDay, today]
  );
  const suggestedKeys = useMemo(() => new Set(suggestions.map((entry) => slotKey(entry.slot))), [suggestions]);

  const dayTimes = useMemo(
    () => (availability?.slots ?? []).filter((slot) => slot.date === selectedDate),
    [availability, selectedDate]
  );
  const dayTimesInPart = partOfDay === "any" ? dayTimes : dayTimes.filter((slot) => partOfDayOf(slot.startTime) === partOfDay);
  const shownTimes = dayTimesInPart.length ? dayTimesInPart : dayTimes;

  const visibleCategories = useMemo(
    () => categoryKeys.filter((key) => key === "all" || activeServices.some((service) => service.category === key)),
    [activeServices]
  );
  const shownServices = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return activeServices.filter(
      (service) =>
        (category === "all" || service.category === category) &&
        (!needle ||
          [service.name[language], service.description[language]].some((text) =>
            text?.toLocaleLowerCase().includes(needle)
          ))
    );
  }, [activeServices, category, query, language]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  };

  const pickSlot = (slot: TimeSlot) => {
    setSelectedDate(slot.date);
    setSelectedSlot(slot);
    setSlotTaken(false);
  };

  const longDate = (date: string) => formatLongDate(date, language);
  const shortDate = (date: string) => formatWeekdayDayMonth(date, language);
  const totalsLabel = `${totalDuration} ${t.common.minutes} · ${formatNumber(totalPrice)} ${t.common.amd}`;
  const preferredBusy = Boolean(preferredDate && availability && !freeCounts.get(preferredDate));

  const header = (
    <header className="sticky top-0 z-30 bg-ink text-white shadow-soft">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 py-3">
        {step === 1 || done ? (
          <Link
            href="/"
            aria-label={t.common.home}
            title={t.common.home}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/12"
            data-testid="page-back"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={goBack}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/12 px-3 py-2 text-sm font-semibold"
            data-testid="book-back"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {w.back}
          </button>
        )}
        <LanguageSwitcher language={language} onLanguageChange={setLanguage} />
      </div>
      {!done ? (
        <div className="mx-auto w-full max-w-md px-4 pb-3">
          <div className="flex gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((index) => (
              <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-champagne" : "bg-white/20"}`} />
            ))}
          </div>
          <p className="mt-2 text-xs font-semibold text-white/75" data-testid="book-step">
            {w.step} {step} {w.of} 4 · {w.steps[step - 1]}
          </p>
        </div>
      ) : null}
    </header>
  );

  if (done) {
    return (
      <main className="min-h-svh bg-porcelain" lang={language}>
        {header}
        <section className="mx-auto w-full max-w-md px-4 py-10 text-center" data-testid="booking-success">
          <CheckCircle2 className="mx-auto h-16 w-16 text-sage" aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-semibold text-ink">{w.successTitle}</h1>
          <p className="mt-3 text-base leading-7 text-graphite">{t.booking.success}</p>
          {done.telegramLinkSentBySms ? (
            <p className="mt-3 text-sm leading-6 text-graphite/80" data-testid="booking-telegram-link-sms">
              {t.booking.telegramLinkSentBySms}
            </p>
          ) : null}
          <ClinicAddressLink
            address={siteData.settings.clinic.address[language]}
            title={t.footer.openMap}
            className="mx-auto mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm"
          />
          <div className="mt-8 grid gap-3">
            <Link href="/" className="flex min-h-14 items-center justify-center rounded-2xl bg-ink px-5 py-4 text-base font-semibold text-white">
              {w.toHome}
            </Link>
            <button
              type="button"
              onClick={restart}
              className="flex min-h-14 items-center justify-center rounded-2xl border border-ink/20 bg-white px-5 py-4 text-base font-semibold text-ink"
            >
              {w.again}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-svh bg-porcelain pb-36" lang={language}>
      {header}

      <div className="mx-auto w-full max-w-md px-4 pt-5">
        {step === 1 ? (
          <section data-testid="book-step-day">
            <h1 className="text-2xl font-semibold text-ink">{w.dayTitle}</h1>
            <p className="mt-1 text-sm leading-6 text-graphite/75">{w.dayHint}</p>
            <div className="mt-4">
              {today ? (
                <MonthCalendar
                  language={language}
                  firstDate={today}
                  lastDate={lastDate}
                  selected={preferredDate}
                  onSelect={(date) => setPreferredDate((current) => (current === date ? null : date))}
                  dayInfo={overviewDayInfo}
                  testIdPrefix="book-day-"
                  name="overview"
                />
              ) : (
                <div className="h-80 animate-pulse rounded-3xl bg-white/70" />
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-graphite/75">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />{w.legendFree}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />{w.legendFew}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-300" />{w.legendFull}</span>
              <span className="inline-flex items-center gap-1.5 line-through decoration-graphite/40">{w.legendOff}</span>
            </div>
            {preferredDate ? (
              <p className="mt-4 rounded-2xl bg-white/80 p-3 text-sm font-semibold text-ink" data-testid="book-preferred">
                <CalendarDays className="mr-2 inline h-4 w-4" aria-hidden="true" />
                {longDate(preferredDate)}
              </p>
            ) : null}
          </section>
        ) : null}

        {step === 2 ? (
          <section data-testid="book-step-services">
            <h1 className="text-2xl font-semibold text-ink">{w.servicesTitle}</h1>
            <p className="mt-1 text-sm leading-6 text-graphite/75">{w.servicesHint}</p>
            <label className="relative mt-4 block">
              <span className="sr-only">{w.search}</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-graphite/50" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={w.search}
                className="field-control min-h-12 pl-12"
                data-testid="book-service-search"
              />
            </label>
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
              {visibleCategories.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  aria-pressed={category === key}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                    category === key ? "border-ink bg-ink text-white" : "border-champagne/70 bg-white/80 text-graphite"
                  }`}
                >
                  {t.services.categories[key]}
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-3">
              {shownServices.length ? (
                shownServices.map((service) => {
                  const isSelected = selectedServiceIds.includes(service.id);
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => toggleService(service.id)}
                      aria-pressed={isSelected}
                      data-testid={`service-toggle-${service.id}`}
                      className={`flex w-full items-start gap-3 rounded-2xl border bg-white/85 p-4 text-left shadow-sm transition ${
                        isSelected ? "border-ink ring-2 ring-ink/10" : "border-champagne/60"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold leading-snug text-ink">{service.name[language]}</span>
                        {service.description[language] ? (
                          <span className="mt-1 line-clamp-2 block text-sm leading-5 text-graphite/70">{service.description[language]}</span>
                        ) : null}
                        <span className="mt-2 flex items-center gap-3 text-sm text-graphite">
                          <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{service.durationMinutes} {t.common.minutes}</span>
                          <span className="font-semibold text-ink">{formatNumber(service.price)} {t.common.amd}</span>
                        </span>
                      </span>
                      <span
                        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                          isSelected ? "border-ink bg-ink text-white" : "border-champagne"
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected ? <CheckCircle2 className="h-4 w-4" /> : null}
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="rounded-2xl bg-white/80 p-4 text-sm text-graphite/75">{w.nothingFound}</p>
              )}
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section data-testid="book-step-time">
            <div className="rounded-3xl border border-champagne/60 bg-white/85 p-4 shadow-sm" data-testid="book-summary">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-sage">{w.yourChoice}</p>
                <button type="button" onClick={goBack} className="min-h-9 text-sm font-semibold text-clinic underline underline-offset-2">
                  {w.change}
                </button>
              </div>
              <ul className="mt-2 grid gap-1">
                {selectedServices.map((service) => (
                  <li key={service.id} className="flex justify-between gap-3 text-sm text-ink">
                    <span className="min-w-0 break-words">{service.name[language]}</span>
                    <span className="shrink-0 text-graphite/70">{service.durationMinutes} {t.common.minutes}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-champagne/50 pt-3 text-sm font-semibold text-ink">
                {t.common.total}: {totalsLabel}
              </p>
              {preferredDate ? (
                <p className="mt-1 text-sm text-graphite/75">
                  {w.preferredDay}: {longDate(preferredDate)}
                </p>
              ) : null}
            </div>

            <h1 className="mt-6 text-2xl font-semibold text-ink">{w.timeTitle}</h1>

            <p className="mt-3 text-sm font-semibold text-ink">{w.partOfDayLabel}</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {partsOfDay.map((part) => (
                <button
                  key={part}
                  type="button"
                  onClick={() => setPartOfDay(part)}
                  aria-pressed={partOfDay === part}
                  data-testid={`book-part-${part}`}
                  className={`min-h-11 rounded-xl border px-1 text-xs font-semibold transition sm:text-sm ${
                    partOfDay === part ? "border-ink bg-ink text-white" : "border-champagne/70 bg-white/80 text-graphite"
                  }`}
                >
                  {w.partsOfDay[part]}
                </button>
              ))}
            </div>

            {slotTaken ? (
              <p role="alert" className="mt-4 rounded-2xl border border-blush/50 bg-blush/14 p-3 text-sm font-semibold text-ink">
                {t.booking.slotTaken}
              </p>
            ) : null}

            {loadingTimes || !availability ? (
              <p className="mt-5 rounded-2xl bg-white/80 p-4 text-sm font-semibold text-graphite">{w.loading}</p>
            ) : !availability.slots.length ? (
              <p className="mt-5 rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm text-ink" data-testid="book-no-times">
                {w.noTimesAtAll}
              </p>
            ) : (
              <>
                <div className="mt-5">
                  <p className="flex items-center gap-2 text-base font-semibold text-ink">
                    <Sparkles className="h-4 w-4 text-blush" aria-hidden="true" />
                    {w.suggestionsTitle}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-graphite/70">
                    {preferredBusy ? w.preferredBusy : w.suggestionsHint}
                  </p>
                  <div className="mt-3 grid gap-2">
                    {suggestions.map((entry, index) => {
                      const isSelected = selectedSlot ? slotKey(selectedSlot) === slotKey(entry.slot) : false;
                      return (
                        <button
                          key={slotKey(entry.slot)}
                          type="button"
                          onClick={() => pickSlot(entry.slot)}
                          aria-pressed={isSelected}
                          data-testid={`book-suggestion-${index}`}
                          className={`flex min-h-16 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                            isSelected ? "border-ink bg-ink text-white shadow-soft" : "border-champagne/60 bg-white/90 text-ink"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold">{shortDate(entry.slot.date)}</span>
                            <span className="mt-0.5 block text-lg font-semibold">
                              {entry.slot.startTime} – {entry.slot.endTime}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              isSelected ? "bg-white/20 text-white" : "bg-pearl text-graphite"
                            }`}
                          >
                            {w.reasons[entry.reason]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-6 text-base font-semibold text-ink">{w.calendarTitle}</p>
                <div className="mt-3">
                  <MonthCalendar
                    language={language}
                    firstDate={today}
                    lastDate={lastDate}
                    selected={selectedDate}
                    onSelect={(date) => {
                      setSelectedDate(date);
                      setSelectedSlot((current) => (current?.date === date ? current : null));
                    }}
                    dayInfo={timesDayInfo}
                    testIdPrefix="booking-date-"
                    name="times"
                  />
                </div>

                {selectedDate ? (
                  <div className="mt-4" data-testid="book-day-times">
                    <p className="text-sm font-semibold text-ink">
                      {w.timesFor} · {shortDate(selectedDate)}
                    </p>
                    {shownTimes.length ? (
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {shownTimes.map((slot) => {
                          const isSelected = selectedSlot ? slotKey(selectedSlot) === slotKey(slot) : false;
                          const isSuggested = suggestedKeys.has(slotKey(slot));
                          return (
                            <button
                              key={slot.startTime}
                              type="button"
                              onClick={() => pickSlot(slot)}
                              aria-pressed={isSelected}
                              data-testid={`booking-slot-${slot.startTime}`}
                              className={`relative min-h-12 rounded-xl border text-base font-semibold transition ${
                                isSelected ? "border-ink bg-ink text-white" : "border-champagne/60 bg-white/90 text-ink"
                              }`}
                            >
                              {slot.startTime}
                              {isSuggested ? (
                                <Star className="absolute right-1 top-1 h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 rounded-2xl bg-white/80 p-3 text-sm text-graphite">{w.noTimesThatDay}</p>
                    )}
                  </div>
                ) : null}
              </>
            )}
          </section>
        ) : null}

        {step === 4 && selectedSlot ? (
          <section data-testid="book-step-details">
            <div className="rounded-3xl bg-ink p-4 text-white shadow-premium" data-testid="book-visit">
              <p className="text-sm font-semibold text-champagne">{w.visit}</p>
              <p className="mt-2 text-lg font-semibold">{longDate(selectedSlot.date)}</p>
              <p className="text-2xl font-semibold">
                {selectedSlot.startTime} – {selectedSlot.endTime}
              </p>
              <p className="mt-2 text-sm text-white/80">{selectedServices.map((service) => service.name[language]).join(", ")}</p>
              <p className="mt-1 text-sm font-semibold">{totalsLabel}</p>
              <ClinicAddressLink
                address={siteData.settings.clinic.address[language]}
                title={t.footer.openMap}
                className="mt-3 flex min-h-11 items-center gap-2 text-sm text-white/85"
              />
            </div>
            <h1 className="mb-4 mt-6 text-2xl font-semibold text-ink">{w.detailsTitle}</h1>
            <ContactStep
              language={language}
              selectedServiceIds={selectedServiceIds}
              slot={selectedSlot}
              telegramAvailable={siteData.telegramAvailable === true}
              onSuccess={(result) => {
                setDone(result);
                window.scrollTo({ top: 0 });
              }}
              onSlotTaken={() => {
                setSlotTaken(true);
                setStep(3);
                window.history.replaceState({ bookStep: 3 }, "");
                void loadTimes(selectedServiceIds, preferredDate);
                window.scrollTo({ top: 0 });
              }}
            />
          </section>
        ) : null}
      </div>

      {step === 1 ? (
        <BottomBar>
          <NextButton enabled={Boolean(preferredDate)} onClick={() => goTo(2)} label={w.next} />
          <button
            type="button"
            onClick={() => {
              setPreferredDate(null);
              goTo(2);
            }}
            disabled={!today}
            className="min-h-11 text-sm font-semibold text-clinic underline underline-offset-2 disabled:opacity-40"
            data-testid="book-any-day"
          >
            {w.anyDay}
          </button>
        </BottomBar>
      ) : null}
      {step === 2 ? (
        <BottomBar>
          {selectedServices.length ? (
            <p className="text-center text-sm font-semibold text-ink" data-testid="book-totals">
              {selectedServices.length} · {totalsLabel}
            </p>
          ) : null}
          <NextButton enabled={selectedServices.length > 0 && Boolean(today)} onClick={() => goTo(3)} label={w.next} />
        </BottomBar>
      ) : null}
      {step === 3 ? (
        <BottomBar>
          {selectedSlot ? (
            <p className="text-center text-sm font-semibold text-ink">
              {shortDate(selectedSlot.date)} · {selectedSlot.startTime}
            </p>
          ) : null}
          <NextButton enabled={Boolean(selectedSlot)} onClick={() => goTo(4)} label={w.next} />
        </BottomBar>
      ) : null}
    </main>
  );
}
