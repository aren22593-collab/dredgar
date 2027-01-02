"use client";

import { useState } from "react";
import { AlertTriangle, UserCheck, UserPlus } from "lucide-react";
import type { Language } from "@/data/translations";
import { adminFetch } from "@/lib/admin/adminFetch";
import { bookingFullName } from "@/lib/bookings/bookingName";
import type { Booking } from "@/types/domain";

const texts: Record<Language, { title: string; typed: string; same: string; other: string; sameHint: string; otherHint: string; failed: string }> = {
  hy: {
    title: "Այս համարով արդեն քարտ կա՝",
    typed: "Կայքում գրել է՝",
    same: "Նույն մարդն է",
    other: "Այլ մարդ է",
    sameHint: "Գրանցումը մնում է այս քարտին։",
    otherHint: "Գրանցումը պահում է կայքում գրված անունը։",
    failed: "Չհաջողվեց պահպանել։ Փորձեք կրկին։"
  },
  ru: {
    title: "На этот номер уже есть карточка:",
    typed: "На сайте указано:",
    same: "Это тот же человек",
    other: "Это другой человек",
    sameHint: "Запись остаётся в этой карточке.",
    otherHint: "Запись сохраняет имя, указанное на сайте.",
    failed: "Не удалось сохранить. Попробуйте ещё раз."
  },
  en: {
    title: "This phone already has a card:",
    typed: "Typed on the site:",
    same: "Same person",
    other: "Another person",
    sameHint: "The booking stays on this card.",
    otherHint: "The booking keeps the name typed on the site.",
    failed: "Could not save. Try again."
  }
};

/**
 * A website booking whose phone belongs to a card with another name (e.g. a
 * mother booking for her daughter): the doctor says whether it is the same
 * person. Shown until answered.
 */
export default function NameCheckNotice({
  booking,
  language,
  onResolved,
  onAnswer
}: {
  booking: Booking;
  language: Language;
  onResolved?: (booking: Booking) => void;
  /** The host sends the answer itself (the booking window: its own action, then a reload). */
  onAnswer?: (answer: "same" | "other") => void | Promise<unknown>;
}) {
  const text = texts[language];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (booking.nameCheck?.status !== "pending") {
    return null;
  }

  const answer = async (value: "same" | "other") => {
    setBusy(true);
    setError("");
    if (onAnswer) {
      try {
        await onAnswer(value);
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const response = await adminFetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "nameCheck", bookingId: booking.id, answer: value })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) throw new Error();
      onResolved?.(data.booking as Booking);
    } catch {
      setError(text.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid={`name-check-${booking.id}`}>
      <p className="flex items-start gap-2 font-semibold">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          {text.title} <b>{booking.nameCheck.cardName}</b>
          <br />
          {text.typed} <b>{bookingFullName(booking)}</b>
        </span>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void answer("same")}
          disabled={busy}
          title={text.sameHint}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-ink shadow-sm disabled:opacity-50"
          data-testid="name-check-same"
        >
          <UserCheck className="h-4 w-4" aria-hidden="true" />
          {text.same}
        </button>
        <button
          type="button"
          onClick={() => void answer("other")}
          disabled={busy}
          title={text.otherHint}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-ink shadow-sm disabled:opacity-50"
          data-testid="name-check-other"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {text.other}
        </button>
      </div>
      {error ? <p className="mt-2 font-semibold text-rose-700">{error}</p> : null}
    </div>
  );
}
