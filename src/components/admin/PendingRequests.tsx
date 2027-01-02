"use client";

import { BellRing, Check, ListChecks, Phone, X } from "lucide-react";
import { useState } from "react";
import type { Language } from "@/data/translations";
import { adminFetch } from "@/lib/admin/adminFetch";
import { refreshBookingUpdates, usePendingBookings } from "@/lib/admin/bookingUpdates";
import { translateApiError } from "@/lib/i18n/apiError";
import { formatDate } from "@/lib/i18n/formatDate";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { Booking } from "@/types/domain";
import { bookingFullName } from "@/lib/bookings/bookingName";
import NameCheckNotice from "./NameCheckNotice";

const labels: Record<Language, { title: string; none: string; hint: string; decline: string; declineConfirm: string }> = {
  hy: {
    title: "Նոր գրանցումներ՝ սպասում են հաստատման",
    none: "Հաստատման սպասող գրանցումներ չկան։",
    hint: "Ստուգեք ժամը և պատասխանեք՝ հաճախորդը սպասում է։",
    decline: "Մերժել",
    declineConfirm: "Մերժե՞լ գրանցումը։ Ժամը կազատվի, հաճախորդը կստանա չեղարկման հաղորդագրություն։"
  },
  ru: {
    title: "Новые записи ждут подтверждения",
    none: "Записей, ожидающих подтверждения, нет.",
    hint: "Проверьте время и ответьте: клиент ждёт.",
    decline: "Отклонить",
    declineConfirm: "Отклонить запись? Время освободится, клиент получит сообщение об отмене."
  },
  en: {
    title: "New bookings are waiting for confirmation",
    none: "No bookings are waiting for confirmation.",
    hint: "Check the time and answer: the client is waiting.",
    decline: "Decline",
    declineConfirm: "Decline the booking? Its time is freed and the client gets a cancellation message."
  }
};

/**
 * On top of every admin page while a client is waiting for an answer.
 * `always`: the place stays (with "none waiting") when nobody is.
 * `onOpen`: shows "Details" (procedures, another time...), where the page has them.
 */
export default function PendingRequests({
  always = false,
  onOpen
}: {
  always?: boolean;
  onOpen?: (booking: Booking) => void;
}) {
  const { language, t } = useLanguage();
  const pending = usePendingBookings();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const text = labels[language];

  if (!pending.length) {
    return always ? (
      <section className="flex items-center gap-2 rounded-3xl border border-champagne/60 bg-white/86 px-5 py-4 text-sm font-semibold text-graphite/65 shadow-soft" data-testid="pending-requests-none">
        <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
        {text.none}
      </section>
    ) : null;
  }

  const answer = async (booking: Booking, action: "confirm" | "cancel") => {
    if (action === "cancel" && !window.confirm(text.declineConfirm)) {
      return;
    }
    setBusy(booking.id);
    setError("");
    try {
      const response = await adminFetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, action })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      if (data.warnings?.length) {
        setError(data.warnings.join(", "));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.clients.somethingWentWrong);
    } finally {
      await refreshBookingUpdates();
      setBusy("");
    }
  };

  return (
    <section className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-4 shadow-soft sm:p-5" aria-live="polite" data-testid="pending-requests">
      <h2 className="flex items-center gap-2 text-base font-semibold text-amber-950 sm:text-lg">
        <BellRing className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{text.title}</span>
        <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-sm text-white">{pending.length}</span>
      </h2>
      <p className="mt-1 text-xs text-amber-900/75 sm:text-sm">{text.hint}</p>
      {error ? <p className="mt-3 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-rose-700">{error}</p> : null}
      <ul className="mt-3 grid gap-3">
        {pending.map((booking) => (
          <li
            key={booking.id}
            className="grid gap-3 rounded-2xl bg-white p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-4"
            data-testid={`pending-request-${booking.id}`}
          >
            <div className="min-w-0">
              <p className="text-base font-bold text-ink">
                {formatDate(booking.date, language)} · {booking.startTime}–{booking.endTime}
              </p>
              <p className="mt-0.5 break-words font-semibold">{bookingFullName(booking)}</p>
              <p className="mt-0.5 break-words text-sm text-graphite/70">
                {booking.servicesSnapshot.map((service) => service.name[language]).join(", ")}
              </p>
              {booking.comment ? <p className="mt-1 break-words text-sm text-graphite/70">{booking.comment}</p> : null}
              <a href={`tel:${booking.phone}`} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-sky-800">
                <Phone className="h-4 w-4" aria-hidden="true" />
                {booking.phone}
              </a>
              <div className="mt-2">
                <NameCheckNotice booking={booking} language={language} onResolved={() => void refreshBookingUpdates()} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button
                type="button"
                onClick={() => void answer(booking, "confirm")}
                disabled={Boolean(busy)}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-sage px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="pending-confirm"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {t.bookings.confirm}
              </button>
              <button
                type="button"
                onClick={() => void answer(booking, "cancel")}
                disabled={Boolean(busy)}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-800 disabled:opacity-50"
                data-testid="pending-decline"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {text.decline}
              </button>
              {onOpen ? (
                <button
                  type="button"
                  onClick={() => onOpen(booking)}
                  className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 py-2 text-sm font-semibold text-ink"
                  data-testid={`booking-open-${booking.id}`}
                >
                  <ListChecks className="h-4 w-4" aria-hidden="true" />
                  {t.common.details}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
