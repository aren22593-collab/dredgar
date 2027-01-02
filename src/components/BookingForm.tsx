"use client";

import { FormEvent, type ReactNode, useMemo, useState } from "react";
import { formatLongDate, formatNumber } from "@/lib/i18n/formatDate";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Send,
  Star,
  UserRound
} from "lucide-react";
import { type Language, translations } from "@/data/translations";
import {
  formatPhoneForDisplay,
  normalizeEnteredPhone
} from "@/lib/phone/armenianPhone";
import { slotKey, type SlotSuggestion } from "@/lib/availability/suggestSlots";
import type {
  AvailabilityResponse,
  BookingPayload,
  BookingResponse
} from "@/types/booking";
import type { MessageChannel, Service, TimeSlot } from "@/types/domain";
import { ChannelPicker } from "./ChannelIcon";

type BookingFormProps = {
  language: Language;
  services: Service[];
  /** Without the clients' Telegram bot the choice would lead nowhere: it is not offered. */
  telegramAvailable?: boolean;
  selectedServiceIds: string[];
  /**
   * The nearest free times to the chosen day (or the soonest ones), offered
   * when that day has no room for the chosen treatments.
   */
  nearest: SlotSuggestion[];
  /** The time of the chosen day that suits the doctor best ("date HH:MM"). */
  recommendedKey: string | null;
  /** No free time at all in the booking window for the chosen treatments. */
  noTimesAtAll: boolean;
  /** Which step of the booking page this is: the times, or the name and phone. */
  part: "time" | "details";
  /** Back to the calendar step. */
  onChangeDay: () => void;
  /** Back to the treatments step. */
  onChangeServices: () => void;
  /** The time chosen before was taken meanwhile: say so above the times. */
  slotTakenNotice?: boolean;
  availability: AvailabilityResponse | null;
  isFindingSlots: boolean;
  selectedDate: string | null;
  selectedSlot: TimeSlot | null;
  onSelectDate: (date: string) => void;
  onSelectSlot: (slot: TimeSlot) => void;
  onBookingSent: (result: { telegramLinkSentBySms: boolean }) => void;
  /** The chosen time was taken meanwhile; reload the slots for the date. */
  onSlotTaken: () => void;
};

const initialForm = {
  firstName: "",
  lastName: "",
  middleName: "",
  phone: "",
  comment: ""
};

const formatPrice = formatNumber;

const parseDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
};

type StepSummaryProps = {
  index: number;
  title: string;
  detail: string;
  complete: boolean;
};

function StepSummary({ index, title, detail, complete }: StepSummaryProps) {
  return (
    <div className="flex gap-3 rounded-2xl bg-white/48 p-3 shadow-sm">
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
          complete ? "bg-ink text-white" : "bg-white/76 text-graphite"
        }`}
      >
        {complete ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : index}
      </span>
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold">{title}</p>
        <p className="mt-1 break-words text-xs leading-5 text-graphite/70">
          {detail}
        </p>
      </div>
    </div>
  );
}

type SectionTitleProps = {
  index: number;
  title: string;
  children?: ReactNode;
};

function SectionTitle({ index, title, children }: SectionTitleProps) {
  return (
    <div className="mb-3 flex items-start gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">
        {index}
      </span>
      <div className="min-w-0">
        <p className="break-words text-base font-semibold text-ink">{title}</p>
        {children ? (
          <p className="mt-1 break-words text-sm leading-6 text-graphite/70">
            {children}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default function BookingForm({
  language,
  services,
  telegramAvailable = false,
  selectedServiceIds,
  nearest,
  recommendedKey,
  noTimesAtAll,
  part,
  onChangeDay,
  onChangeServices,
  slotTakenNotice = false,
  availability,
  isFindingSlots,
  selectedDate,
  selectedSlot,
  onSelectDate,
  onSelectSlot,
  onBookingSent,
  onSlotTaken
}: BookingFormProps) {
  const t = translations[language];
  const [form, setForm] = useState(initialForm);
  const [channel, setChannel] = useState<MessageChannel>("sms");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error" | "slotTaken" | "tooMany"
  >("idle");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  // The number as it will be used, so the client can spot a typo before sending.
  const enteredPhone = form.phone.replace(/\D/g, "").length >= 8 ? normalizeEnteredPhone(form.phone) : null;
  const [dataConsent, setDataConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);

  const selectedServices = useMemo(
    () => services.filter((service) => selectedServiceIds.includes(service.id)),
    [services, selectedServiceIds]
  );

  const totalDuration = selectedServices.reduce(
    (sum, service) => sum + service.durationMinutes,
    0
  );
  const totalPrice = selectedServices.reduce(
    (sum, service) => sum + service.price,
    0
  );


  const visibleSlots = useMemo(
    () => availability?.slots.filter((slot) => slot.date === selectedDate) ?? [],
    [availability, selectedDate]
  );

  const selectedDateLabel = selectedDate
    ? formatLongDate(parseDateKey(selectedDate), language)
    : t.booking.notSelected;

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setStatus("idle");
    if (field === "phone") {
      setPhoneError(null);
    }
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSelectDate = (date: string) => {
    setStatus("idle");
    onSelectDate(date);
  };

  const handleSelectSlot = (slot: TimeSlot) => {
    setStatus("idle");
    onSelectSlot(slot);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedSlot || !selectedServiceIds.length) {
      setStatus("error");
      return;
    }

    const normalizedPhone = normalizeEnteredPhone(form.phone);

    if (!normalizedPhone) {
      setPhoneError(t.booking.phoneInvalid);
      setStatus("idle");
      return;
    }

    if (!dataConsent) {
      setConsentError(true);
      setStatus("idle");
      return;
    }

    setStatus("loading");

    const payload: BookingPayload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      middleName: form.middleName.trim(),
      phone: normalizedPhone,
      selectedServiceIds,
      selectedSlot,
      comment: form.comment.trim(),
      preferredChannel: channel,
      language,
      dataConsent: true,
      marketingConsent
    };

    try {
      const response = await fetch("/api/booking", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = (await response.json().catch(() => null)) as
        | BookingResponse
        | null;

      // 409 slot_taken: someone booked this time a moment earlier (or it
      // became unavailable) - explain it and show the fresh slots.
      if (
        response.status === 409 &&
        (data?.code === "slot_taken" || data?.code === "slot_unavailable")
      ) {
        setStatus("slotTaken");
        onSlotTaken();
        return;
      }

      if (response.status === 429) {
        setStatus("tooMany");
        return;
      }

      if (!response.ok || data?.success !== true) {
        throw new Error(data?.message ?? "Booking request failed");
      }
      const telegramLinkSentBySms = data.booking?.telegramLinkSentBySms === true;
      setStatus("success");
      setPhoneError(null);
      setForm(initialForm);
      setChannel("sms");
      setDataConsent(false);
      setMarketingConsent(false);
      onBookingSent({ telegramLinkSentBySms });
    } catch {
      setStatus("error");
    }
  };

  // What the client has chosen so far, at the top of the time and details steps.
  const summary = (
    <div className="min-w-0 rounded-3xl bg-champagne-glow p-5 text-ink shadow-soft" data-testid="booking-summary">
      <p className="text-sm font-semibold">{t.bookingPage.yourChoice}</p>
      <div className="mt-3 grid gap-3">
        <StepSummary index={1} title={t.bookingPage.chosenDay} detail={selectedDateLabel} complete={Boolean(selectedDate)} />
        <StepSummary
          index={2}
          title={t.bookingPage.chosenService}
          detail={
            selectedServices.length
              ? selectedServices.map((service) => service.name[language]).join(", ")
              : t.services.emptySelection
          }
          complete={selectedServices.length > 0}
        />
        {part === "details" ? (
          <StepSummary
            index={3}
            title={t.bookingPage.chosenTime}
            detail={selectedSlot ? `${selectedSlot.startTime} - ${selectedSlot.endTime}` : t.booking.notSelected}
            complete={Boolean(selectedSlot)}
          />
        ) : null}
      </div>
      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/35 bg-white/40 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 break-words text-base font-semibold">
          <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t.common.total}: {totalDuration} {t.common.minutes} · {formatPrice(totalPrice)} {t.common.amd}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onChangeDay}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-white"
            data-testid="booking-change-day"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            {t.bookingPage.changeDay}
          </button>
          <button
            type="button"
            onClick={onChangeServices}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-white"
            data-testid="booking-change-services"
          >
            {t.bookingPage.changeServices}
          </button>
        </div>
      </div>
    </div>
  );

  if (part === "time") {
    return (
      <div className="grid min-w-0 gap-5" id="booking">
        {summary}
        {slotTakenNotice ? (
          <div role="alert" className="rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm font-semibold leading-6 text-ink">
            {t.booking.slotTaken}
          </div>
        ) : null}
          <div className="min-w-0 rounded-3xl border border-champagne/60 bg-white/72 p-4 shadow-sm" id="booking-times" data-testid="booking-times">
            <SectionTitle index={3} title={t.booking.timeStep}>
              {selectedDate ? `${t.bookingPage.timesForDay} · ${selectedDateLabel}` : t.bookingPage.chooseDayFirst}
            </SectionTitle>
            {!selectedServices.length ? (
              <div className="rounded-2xl border border-champagne/60 bg-porcelain p-4 text-sm leading-6 text-graphite">
                {t.booking.selectServicesFirst}
              </div>
            ) : isFindingSlots || !availability ? (
              <div className="rounded-2xl border border-champagne/60 bg-porcelain p-4 text-sm font-semibold text-graphite">
                {t.services.findingSlots}
              </div>
            ) : noTimesAtAll ? (
              <div className="rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink" data-testid="booking-no-times">
                {t.bookingPage.noTimesAtAll}
              </div>
            ) : selectedDate && visibleSlots.length ? (
              <div className="grid min-w-0 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                {visibleSlots.map((slot) => {
                  const isSelected =
                    selectedSlot?.date === slot.date &&
                    selectedSlot.startTime === slot.startTime;
                  const isRecommended = recommendedKey === slotKey(slot);

                  return (
                    <button
                      key={`${slot.date}-${slot.startTime}`}
                      type="button"
                      onClick={() => handleSelectSlot(slot)}
                      data-testid={`booking-slot-${slot.startTime}`}
                      className={`min-h-14 min-w-0 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                        isSelected
                          ? "border-ink bg-ink text-white shadow-soft"
                          : "border-champagne/60 bg-white/82 text-ink hover:border-ink/40"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2 break-words text-base">
                        {slot.startTime} - {slot.endTime}
                        {isRecommended ? (
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${isSelected ? "bg-white/20" : "bg-pearl text-graphite"}`}>
                            <Star className="h-3 w-3" aria-hidden="true" />
                            {t.bookingPage.recommended}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block break-words text-xs opacity-75">
                        {selectedDateLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid min-w-0 gap-3">
                {selectedDate ? (
                  <p className="rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink" data-testid="booking-day-busy">
                    {t.bookingPage.dayBusy}
                  </p>
                ) : null}
                <p className="text-sm font-semibold text-ink">{t.bookingPage.nearestTitle}</p>
                <div className="grid min-w-0 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                  {nearest.map((entry, index) => {
                    const slot = entry.slot;
                    const isSelected = selectedSlot ? slotKey(selectedSlot) === slotKey(slot) : false;
                    return (
                      <button
                        key={slotKey(slot)}
                        type="button"
                        onClick={() => {
                          handleSelectDate(slot.date);
                          handleSelectSlot(slot);
                        }}
                        data-testid={`booking-suggestion-${index}`}
                        data-date={slot.date}
                        data-time={slot.startTime}
                        className={`min-h-14 min-w-0 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                        isSelected
                          ? "border-ink bg-ink text-white shadow-soft"
                          : "border-champagne/60 bg-white/82 text-ink hover:border-ink/40"
                      }`}
                      >
                        <span className="block break-words text-base">
                          {slot.startTime} - {slot.endTime}
                        </span>
                        <span className="mt-1 block break-words text-xs opacity-75">
                          {formatLongDate(parseDateKey(slot.date), language)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-5" id="booking">
      {summary}
      <form onSubmit={handleSubmit} className="min-w-0">
          <div className="min-w-0 rounded-3xl border border-champagne/60 bg-white/72 p-4 shadow-sm">
            <SectionTitle index={4} title={t.booking.contactStep}>
              {t.booking.contactStepHint}
            </SectionTitle>

            <div className="grid min-w-0 gap-5 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
              <label className="min-w-0">
                <span className="field-label">{t.booking.firstName}</span>
                <div className="relative">
                  <UserRound
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage"
                    aria-hidden="true"
                  />
                  <input
                    className="field-control min-h-12 pl-12"
                    value={form.firstName}
                    onChange={(event) =>
                      updateField("firstName", event.target.value)
                    }
                    placeholder={t.booking.firstNamePlaceholder}
                    autoComplete="given-name"
                    data-testid="booking-first-name"
                    required
                  />
                </div>
              </label>

              <label className="min-w-0">
                <span className="field-label">{t.booking.lastName}</span>
                <div className="relative">
                  <UserRound
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage"
                    aria-hidden="true"
                  />
                  <input
                    className="field-control min-h-12 pl-12"
                    value={form.lastName}
                    onChange={(event) =>
                      updateField("lastName", event.target.value)
                    }
                    placeholder={t.booking.lastNamePlaceholder}
                    autoComplete="family-name"
                    data-testid="booking-last-name"
                    required
                  />
                </div>
              </label>

              {/* Father's name (Aren, Jan 2027): tells apart clients with the same name. */}
              <label className="min-w-0">
                <span className="field-label">{t.booking.middleName}</span>
                <div className="relative">
                  <UserRound
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage"
                    aria-hidden="true"
                  />
                  <input
                    className="field-control min-h-12 pl-12"
                    value={form.middleName}
                    onChange={(event) =>
                      updateField("middleName", event.target.value)
                    }
                    placeholder={t.booking.middleNamePlaceholder}
                    autoComplete="additional-name"
                    data-testid="booking-middle-name"
                    required
                  />
                </div>
              </label>
            </div>

            <label className="mt-5 block min-w-0">
              <span className="field-label">{t.booking.phone}</span>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage"
                  aria-hidden="true"
                />
                <input
                  className="field-control min-h-12 pl-12"
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder={t.booking.phonePlaceholder}
                  autoComplete="tel"
                  data-testid="booking-phone"
                  aria-describedby={phoneError ? "booking-phone-error" : undefined}
                  aria-invalid={Boolean(phoneError)}
                  inputMode="tel"
                  type="tel"
                  required
                />
              </div>
              {phoneError ? (
                <p
                  id="booking-phone-error"
                  className="mt-2 text-sm font-semibold text-[#9f3f37]"
                >
                  {phoneError}
                </p>
              ) : enteredPhone ? (
                <p className="mt-2 text-xs font-semibold text-graphite/70" data-testid="booking-phone-check">
                  {t.booking.phoneCheck.replace("{phone}", formatPhoneForDisplay(enteredPhone))}
                </p>
              ) : null}
            </label>

            {/* Automatic messages go only by SMS and Telegram (WhatsApp is written
                by hand from the admin). Without the clients' Telegram bot SMS is
                the only choice, so there is nothing to pick. */}
            {telegramAvailable ? (
              <fieldset className="mt-5 min-w-0" data-testid="booking-channel">
                <legend className="field-label">{t.booking.channelLabel}</legend>
                <p className="-mt-1 mb-3 text-xs leading-5 text-graphite/65">
                  {t.booking.channelHint}
                </p>
                <ChannelPicker
                  value={channel}
                  onChange={setChannel}
                  name="booking-channel"
                  channels={["sms", "telegram"]}
                />
              </fieldset>
            ) : null}

            <label className="mt-5 block min-w-0">
              <span className="field-label">{t.booking.comment}</span>
              <div className="relative">
                <MessageCircle
                  className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-sage"
                  aria-hidden="true"
                />
                <textarea
                  className="field-control min-h-32 resize-none pl-12"
                  value={form.comment}
                  onChange={(event) => updateField("comment", event.target.value)}
                  placeholder={t.booking.commentPlaceholder}
                />
              </div>
            </label>
          </div>

          <div className="mt-5 grid gap-3 text-sm leading-6 text-ink" data-testid="booking-consents">
            <label className="flex min-w-0 items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0"
                checked={dataConsent}
                onChange={(event) => {
                  setDataConsent(event.target.checked);
                  setConsentError(false);
                }}
                data-testid="booking-consent"
                aria-describedby={consentError ? "booking-consent-error" : undefined}
                aria-invalid={consentError}
              />
              <span className="min-w-0 break-words">
                {t.booking.consentLabel}{" "}
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline underline-offset-2"
                >
                  {t.booking.consentLink}
                </a>
                <span aria-hidden="true"> *</span>
              </span>
            </label>
            {consentError ? (
              <p id="booking-consent-error" role="alert" className="text-sm font-semibold text-[#9f3f37]">
                {t.booking.consentRequired}
              </p>
            ) : null}
            <label className="flex min-w-0 items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0"
                checked={marketingConsent}
                onChange={(event) => setMarketingConsent(event.target.checked)}
                data-testid="booking-marketing-consent"
              />
              <span className="min-w-0 break-words">{t.booking.marketingConsentLabel}</span>
            </label>
          </div>

          {status === "error" ? (
            <div className="mt-5 rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink">
              {t.booking.error}
            </div>
          ) : null}

          {status === "tooMany" ? (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink"
            >
              {t.booking.tooManyRequests}
            </div>
          ) : null}

          {status === "slotTaken" ? (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm font-semibold leading-6 text-ink"
            >
              {t.booking.slotTaken}
            </div>
          ) : null}

          <button
            type="submit"
            data-testid="booking-submit"
            disabled={status === "loading" || !selectedSlot || !selectedServiceIds.length}
            className="mt-7 inline-flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-center text-sm font-semibold text-white shadow-premium transition hover:bg-clinic disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">
              {status === "loading" ? t.booking.loading : t.booking.submit}
            </span>
          </button>
      </form>
    </div>
  );
}
