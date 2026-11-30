"use client";

import { FormEvent, useState } from "react";
import { MessageCircle, Phone, Send, UserRound } from "lucide-react";
import { type Language, translations } from "@/data/translations";
import { PHONE_ERROR, normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import type { BookingPayload, BookingResponse } from "@/types/booking";
import type { MessageChannel, TimeSlot } from "@/types/domain";
import { ChannelPicker } from "../ChannelIcon";

type ContactStepProps = {
  language: Language;
  selectedServiceIds: string[];
  slot: TimeSlot;
  /** Without the clients' Telegram bot the choice would lead nowhere: it is not offered. */
  telegramAvailable: boolean;
  onSuccess: (result: { telegramLinkSentBySms: boolean }) => void;
  /** The chosen time was taken meanwhile: go back and pick another. */
  onSlotTaken: () => void;
};

const initialForm = { firstName: "", lastName: "", phone: "", comment: "" };

/** The last step of the booking page: the client's name, phone, channel and consents. */
export default function ContactStep({
  language,
  selectedServiceIds,
  slot,
  telegramAvailable,
  onSuccess,
  onSlotTaken
}: ContactStepProps) {
  const t = translations[language];
  const [form, setForm] = useState(initialForm);
  const [channel, setChannel] = useState<MessageChannel>("sms");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "tooMany">("idle");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [dataConsent, setDataConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setStatus("idle");
    if (field === "phone") {
      setPhoneError(null);
    }
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedPhone = normalizePhoneNumber(form.phone);
    if (!normalizedPhone) {
      setPhoneError(PHONE_ERROR);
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
      phone: normalizedPhone,
      selectedServiceIds,
      selectedSlot: { date: slot.date, startTime: slot.startTime, endTime: slot.endTime },
      comment: form.comment.trim(),
      preferredChannel: channel,
      language,
      dataConsent: true,
      marketingConsent
    };

    try {
      const response = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = (await response.json().catch(() => null)) as BookingResponse | null;

      // Someone booked this time a moment earlier (or it became unavailable).
      if (response.status === 409 && (data?.code === "slot_taken" || data?.code === "slot_unavailable")) {
        setStatus("idle");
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
      onSuccess({ telegramLinkSentBySms: data.booking?.telegramLinkSentBySms === true });
    } catch {
      setStatus("error");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4" data-testid="booking-contact-form">
      <label className="block min-w-0">
        <span className="field-label">{t.booking.firstName}</span>
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage" aria-hidden="true" />
          <input
            className="field-control min-h-12 pl-12"
            value={form.firstName}
            onChange={(event) => updateField("firstName", event.target.value)}
            placeholder={t.booking.firstNamePlaceholder}
            autoComplete="given-name"
            data-testid="booking-first-name"
            required
          />
        </div>
      </label>

      <label className="block min-w-0">
        <span className="field-label">{t.booking.lastName}</span>
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage" aria-hidden="true" />
          <input
            className="field-control min-h-12 pl-12"
            value={form.lastName}
            onChange={(event) => updateField("lastName", event.target.value)}
            placeholder={t.booking.lastNamePlaceholder}
            autoComplete="family-name"
            data-testid="booking-last-name"
            required
          />
        </div>
      </label>

      <label className="block min-w-0">
        <span className="field-label">{t.booking.phone}</span>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sage" aria-hidden="true" />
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
          <p id="booking-phone-error" className="mt-2 text-sm font-semibold text-[#9f3f37]">
            {phoneError}
          </p>
        ) : null}
      </label>

      {/* Automatic messages go only by SMS and Telegram (WhatsApp is written by
          hand from the admin). Without the clients' Telegram bot SMS is the
          only choice, so there is nothing to pick. */}
      {telegramAvailable ? (
        <fieldset className="min-w-0" data-testid="booking-channel">
          <legend className="field-label">{t.booking.channelLabel}</legend>
          <p className="-mt-1 mb-3 text-xs leading-5 text-graphite/65">{t.booking.channelHint}</p>
          <ChannelPicker value={channel} onChange={setChannel} name="booking-channel" channels={["sms", "telegram"]} />
        </fieldset>
      ) : null}

      <label className="block min-w-0">
        <span className="field-label">{t.booking.comment}</span>
        <div className="relative">
          <MessageCircle className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-sage" aria-hidden="true" />
          <textarea
            className="field-control min-h-28 resize-none pl-12"
            value={form.comment}
            onChange={(event) => updateField("comment", event.target.value)}
            placeholder={t.booking.commentPlaceholder}
          />
        </div>
      </label>

      <div className="grid gap-3 text-sm leading-6 text-ink" data-testid="booking-consents">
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
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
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
        <div role="alert" className="rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink">
          {t.booking.error}
        </div>
      ) : null}
      {status === "tooMany" ? (
        <div role="alert" className="rounded-2xl border border-blush/50 bg-blush/14 p-4 text-sm leading-6 text-ink">
          {t.booking.tooManyRequests}
        </div>
      ) : null}

      <button
        type="submit"
        data-testid="booking-submit"
        disabled={status === "loading"}
        className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-base font-semibold text-white shadow-premium transition hover:bg-clinic disabled:cursor-not-allowed disabled:opacity-55"
      >
        <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
        {status === "loading" ? t.booking.loading : t.booking.submit}
      </button>
    </form>
  );
}
