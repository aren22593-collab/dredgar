"use client";

import { useState } from "react";
import { ExternalLink, MessageCircle, X } from "lucide-react";
import type { Language } from "@/data/translations";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { formatMessageDate } from "@/lib/sms/templates";
import {
  whatsappLink,
  whatsappTemplateText,
  type WhatsAppTemplate
} from "@/lib/messaging/whatsappLink";

/**
 * "Write in WhatsApp": WhatsApp is manual only (November 2026). The doctor
 * picks a template, edits the text and opens WhatsApp on his phone with it;
 * he decides himself whether to send. On a phone with both WhatsApp and
 * WhatsApp Business, Android asks which one to open.
 */

const labels: Record<
  Language,
  {
    button: string;
    title: string;
    hint: string;
    templates: Record<WhatsAppTemplate, string>;
    text: string;
    open: string;
    close: string;
    invalidPhone: string;
    clientLanguage: string;
  }
> = {
  hy: {
    button: "Գրել WhatsApp-ով",
    title: "Հաղորդագրություն WhatsApp-ով",
    hint: "Կբացվի WhatsApp-ը՝ պատրաստ տեքստով։ Ուղարկելու որոշումը Ձերն է։",
    templates: { reminder: "Հիշեցում", birthday: "Շնորհավորանք", free: "Ազատ տեքստ" },
    text: "Տեքստ",
    open: "Բացել WhatsApp-ը",
    close: "Փակել",
    invalidPhone: "Հեռախոսահամարը սխալ է",
    clientLanguage: "Հաճախորդի լեզուն"
  },
  ru: {
    button: "Написать в WhatsApp",
    title: "Сообщение в WhatsApp",
    hint: "Откроется WhatsApp с готовым текстом. Отправлять или нет, решаете вы.",
    templates: { reminder: "Напоминание", birthday: "Поздравление", free: "Свободный текст" },
    text: "Текст",
    open: "Открыть WhatsApp",
    close: "Закрыть",
    invalidPhone: "Неверный номер телефона",
    clientLanguage: "Язык клиента"
  },
  en: {
    button: "Write in WhatsApp",
    title: "WhatsApp message",
    hint: "WhatsApp opens with the text ready. You decide whether to send it.",
    templates: { reminder: "Reminder", birthday: "Greeting", free: "Free text" },
    text: "Text",
    open: "Open WhatsApp",
    close: "Close",
    invalidPhone: "Invalid phone number",
    clientLanguage: "Client's language"
  }
};

const languageNames: Record<Language, string> = { hy: "Հայերեն", ru: "Русский", en: "English" };

export default function WhatsAppWriteButton({
  phone,
  name,
  clientLanguage = "hy",
  booking,
  className = "",
  testId = "whatsapp-write"
}: {
  phone: string;
  name?: string;
  /** Texts are written in the client's language. */
  clientLanguage?: Language;
  /** The visit for the reminder text (date YYYY-MM-DD, time HH:MM). */
  booking?: { date: string; startTime: string } | null;
  className?: string;
  testId?: string;
}) {
  const { language } = useLanguage();
  const l = labels[language];
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState<WhatsAppTemplate>(booking ? "reminder" : "free");
  const [text, setText] = useState("");

  const textFor = (next: WhatsAppTemplate) =>
    whatsappTemplateText(next, clientLanguage, {
      name,
      date: booking ? formatMessageDate(booking.date) : undefined,
      time: booking?.startTime
    });

  const choose = (next: WhatsAppTemplate) => {
    setTemplate(next);
    setText(textFor(next));
  };

  const href = whatsappLink(phone, text);
  const templates: WhatsAppTemplate[] = booking ? ["reminder", "birthday", "free"] : ["birthday", "free"];

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
          setText(textFor(template));
        }}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#1f9d55] px-4 text-sm font-semibold text-white shadow-sm ${className}`}
        data-testid={testId}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {l.button}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-3 sm:items-center"
          onClick={(event) => {
            event.stopPropagation();
            setOpen(false);
          }}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={l.title}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-5 shadow-soft"
            data-testid={`${testId}-dialog`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-ink">{l.title}</h3>
                <p className="mt-1 text-xs leading-5 text-graphite/65">{l.hint}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={l.close}
                className="rounded-full p-2 text-graphite/60 hover:bg-pearl"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup">
              {templates.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={template === item}
                  onClick={() => choose(item)}
                  className={`min-h-10 rounded-2xl border px-3 text-sm font-semibold ${
                    template === item
                      ? "border-ink bg-white text-ink ring-2 ring-ink"
                      : "border-champagne/70 bg-pearl text-ink"
                  }`}
                  data-testid={`${testId}-template-${item}`}
                >
                  {l.templates[item]}
                </button>
              ))}
            </div>

            <label className="mt-4 block">
              <span className="text-xs font-semibold text-graphite/60">
                {l.text} · {l.clientLanguage}: {languageNames[clientLanguage]}
              </span>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={5}
                maxLength={1000}
                className="mt-1 w-full rounded-2xl border border-champagne/70 bg-white p-3 text-sm text-ink"
                data-testid={`${testId}-text`}
              />
            </label>

            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#1f9d55] px-4 text-sm font-semibold text-white"
                data-testid={`${testId}-open`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {l.open}
              </a>
            ) : (
              <p className="mt-3 text-sm font-semibold text-[#9f3f37]">{l.invalidPhone}</p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
