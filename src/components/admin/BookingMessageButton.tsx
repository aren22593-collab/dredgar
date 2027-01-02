"use client";

import { useState } from "react";
import { ExternalLink, MessageSquareText, Send, X } from "lucide-react";
import type { Language } from "@/data/translations";
import { ChannelPicker } from "@/components/ChannelIcon";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { formatMessageDate } from "@/lib/sms/templates";
import { whatsappLink, whatsappTemplateText, type WhatsAppTemplate } from "@/lib/messaging/whatsappLink";
import type { Booking, MessageChannel } from "@/types/domain";

type Labels = {
  button: string;
  title: string;
  channel: string;
  clientChose: string;
  templates: Record<WhatsAppTemplate, string>;
  text: string;
  send: string;
  openWhatsApp: string;
  whatsappHint: string;
  telegramHint: string;
  close: string;
  sending: string;
  result: Record<string, string>;
};

const labels: Record<Language, Labels> = {
  hy: {
    button: "Գրել հաճախորդին",
    title: "Հաղորդագրություն հաճախորդին",
    channel: "Ինչով ուղարկել",
    clientChose: "հաճախորդի ընտրածը",
    templates: { reminder: "Հիշեցում այցի մասին", birthday: "Շնորհավորանք", free: "Ազատ տեքստ" },
    text: "Տեքստ",
    send: "Ուղարկել",
    openWhatsApp: "Բացել WhatsApp-ը",
    whatsappHint: "WhatsApp-ը կբացվի պատրաստ տեքստով, ուղարկում եք Դուք։",
    telegramHint: "Եթե հաճախորդը չի բացել Telegram բոտը, հաղորդագրությունը կգնա SMS-ով։",
    close: "Փակել",
    sending: "Ուղարկվում է…",
    result: {
      sent: "Ուղարկված է։",
      sent_sms_fallback: "Telegram-ով չստացվեց, ուղարկվեց SMS-ով։",
      queued: "Հերթում է. կուղարկվի ավելի ուշ (հանգստի ժամեր կամ ուղարկումն անջատված է)։",
      retrying: "Հիմա չստացվեց, ծրագիրը նորից կփորձի։",
      failed: "Չհաջողվեց ուղարկել։"
    }
  },
  ru: {
    button: "Написать клиенту",
    title: "Сообщение клиенту",
    channel: "Чем отправить",
    clientChose: "выбор клиента",
    templates: { reminder: "Напоминание о визите", birthday: "Поздравление", free: "Свой текст" },
    text: "Текст",
    send: "Отправить",
    openWhatsApp: "Открыть WhatsApp",
    whatsappHint: "WhatsApp откроется с готовым текстом, отправляете вы сами.",
    telegramHint: "Если клиент не открыл Telegram-бота, сообщение уйдёт по SMS.",
    close: "Закрыть",
    sending: "Отправляется…",
    result: {
      sent: "Отправлено.",
      sent_sms_fallback: "Через Telegram не получилось, отправлено по SMS.",
      queued: "В очереди: уйдёт позже (тихие часы или отправка выключена).",
      retrying: "Сейчас не получилось, программа попробует ещё раз.",
      failed: "Не удалось отправить."
    }
  },
  en: {
    button: "Message the client",
    title: "Message to the client",
    channel: "Send by",
    clientChose: "client's choice",
    templates: { reminder: "Visit reminder", birthday: "Greeting", free: "Own text" },
    text: "Text",
    send: "Send",
    openWhatsApp: "Open WhatsApp",
    whatsappHint: "WhatsApp opens with the text ready; you send it yourself.",
    telegramHint: "If the client never opened the Telegram bot, the message goes by SMS.",
    close: "Close",
    sending: "Sending…",
    result: {
      sent: "Sent.",
      sent_sms_fallback: "Telegram did not work; sent by SMS.",
      queued: "Queued: it goes out later (quiet hours or sending is off).",
      retrying: "It did not work now; the app will try again.",
      failed: "Could not send."
    }
  }
};

/**
 * "Message the client" on the Bookings page and in the booking window: SMS or Telegram are sent by the
 * app; WhatsApp is manual (the doctor's WhatsApp opens with the text). The
 * client's own channel is chosen first; the doctor may pick another one.
 */
export default function BookingMessageButton({
  booking,
  className = "",
  testId = `booking-message-${booking.id}`
}: {
  booking: Booking;
  className?: string;
  testId?: string;
}) {
  const { language, t } = useLanguage();
  const l = labels[language];
  const clientChannel: MessageChannel = booking.preferredChannel ?? "sms";
  const clientLanguage: Language = booking.language ?? "hy";
  // A finished or cancelled visit has nothing to be reminded of.
  const upcoming = booking.status === "pending" || booking.status === "confirmed";
  const templates: WhatsAppTemplate[] = upcoming ? ["reminder", "birthday", "free"] : ["birthday", "free"];
  const firstTemplate: WhatsAppTemplate = upcoming ? "reminder" : "free";
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<MessageChannel>(clientChannel);
  const [template, setTemplate] = useState<WhatsAppTemplate>("reminder");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const textFor = (next: WhatsAppTemplate) =>
    whatsappTemplateText(next, clientLanguage, {
      name: booking.firstName,
      date: formatMessageDate(booking.date),
      time: booking.startTime
    });

  // The reminder uses the doctor's stored text (Admin → SMS), the same as the
  // automatic one; the built-in text is shown only until it arrives or if it fails.
  const [storedReminder, setStoredReminder] = useState<string | null>(null);
  const loadStoredReminder = async () => {
    try {
      const response = await adminFetch(`/api/admin/bookings/message?bookingId=${encodeURIComponent(booking.id)}`);
      const data = await response.json();
      const value = response.ok && typeof data.text === "string" ? data.text.trim() : "";
      if (!value) return;
      setStoredReminder(value);
      // Only replace the text while the reminder is chosen and not yet edited.
      setText((current) => (current === textFor("reminder") ? value : current));
    } catch {
      // Keep the built-in text.
    }
  };

  const chooseTemplate = (next: WhatsAppTemplate) => {
    setTemplate(next);
    setText(next === "reminder" && storedReminder ? storedReminder : textFor(next));
  };

  const openDialog = () => {
    setChannel(clientChannel);
    setTemplate(firstTemplate);
    setText(firstTemplate === "reminder" && storedReminder ? storedReminder : textFor(firstTemplate));
    setNotice(null);
    setOpen(true);
    if (upcoming) void loadStoredReminder();
  };

  const send = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const response = await adminFetch("/api/admin/bookings/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, channel, text })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      const status = String(data.result?.status ?? "sent");
      setNotice({ ok: status !== "failed", text: l.result[status] ?? l.result.sent });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error && error.message ? error.message : l.result.failed });
    } finally {
      setBusy(false);
    }
  };

  const whatsappHref = whatsappLink(booking.phone, text);

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-900 ${className}`}
        data-testid={testId}
      >
        <MessageSquareText className="h-4 w-4" aria-hidden="true" />
        {l.button}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={l.title}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[#F8F3EF] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-premium sm:max-w-lg sm:rounded-3xl sm:p-6"
            data-testid="booking-message-dialog"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xl font-semibold text-ink">{l.title}</h3>
                <p className="mt-1 text-sm font-semibold text-graphite/70">
                  {`${booking.firstName} ${booking.lastName}`.trim()} · {booking.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={l.close}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-ink shadow-sm"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-xs font-semibold text-graphite/60">
              {l.channel} <span className="text-graphite/45">({l.clientChose}: {clientChannel === "whatsapp" ? "WhatsApp" : clientChannel === "telegram" ? "Telegram" : "SMS"})</span>
            </p>
            <div className="mt-2">
              <ChannelPicker value={channel} onChange={setChannel} name="booking-message-channel" />
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup">
              {templates.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={template === item}
                  onClick={() => chooseTemplate(item)}
                  className={`min-h-10 rounded-2xl border px-3 text-sm font-semibold ${
                    template === item ? "border-ink bg-white text-ink ring-2 ring-ink" : "border-champagne/70 bg-white/70 text-ink"
                  }`}
                >
                  {l.templates[item]}
                </button>
              ))}
            </div>

            <label className="mt-4 block">
              <span className="text-xs font-semibold text-graphite/60">{l.text}</span>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={5}
                maxLength={1000}
                className="field-control mt-1 min-h-28"
                data-testid="booking-message-text"
              />
            </label>

            <p className="mt-2 text-xs text-graphite/60">
              {channel === "whatsapp" ? l.whatsappHint : channel === "telegram" ? l.telegramHint : ""}
            </p>

            {notice ? (
              <p
                className={`mt-3 rounded-2xl px-3 py-2 text-sm font-semibold ${notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}
                data-testid="booking-message-notice"
              >
                {notice.text}
              </p>
            ) : null}

            {channel === "whatsapp" ? (
              whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#1f9d55] px-4 text-sm font-semibold text-white"
                  data-testid="booking-message-whatsapp"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {l.openWhatsApp}
                </a>
              ) : null
            ) : (
              <button
                type="button"
                onClick={() => void send()}
                disabled={busy || !text.trim()}
                className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="booking-message-send"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {busy ? l.sending : l.send}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
