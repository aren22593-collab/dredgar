import type { Language } from "@/data/translations";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";

/**
 * Manual WhatsApp (November 2026): the doctor writes to a client from his own
 * WhatsApp. The admin only opens a wa.me link with a ready text; nothing is
 * sent automatically and no WhatsApp API is used.
 */

/**
 * The phone as wa.me wants it: digits with the country code, no "+", spaces
 * or leading 0 (e.g. "091 23 45 67" -> "37491234567"). Null when invalid.
 */
export function whatsappPhoneDigits(phone: string | undefined | null): string | null {
  const normalized = normalizePhoneNumber(phone ?? "");
  return normalized ? normalized.replace(/\D/g, "") : null;
}

/** https://wa.me/<digits>?text=<text>, or null for an invalid phone. */
export function whatsappLink(phone: string | undefined | null, text = ""): string | null {
  const digits = whatsappPhoneDigits(phone);
  if (!digits) {
    return null;
  }
  const trimmed = text.trim();
  return trimmed ? `https://wa.me/${digits}?text=${encodeURIComponent(trimmed)}` : `https://wa.me/${digits}`;
}

export type WhatsAppTemplate = "reminder" | "birthday" | "free";

export type WhatsAppTextInput = {
  name?: string;
  /** Already formatted for the client's language. */
  date?: string;
  time?: string;
};

const greeting: Record<Language, (name: string) => string> = {
  hy: (name) => (name ? `Բարև Ձեզ, ${name}։` : "Բարև Ձեզ։"),
  ru: (name) => (name ? `Здравствуйте, ${name}!` : "Здравствуйте!"),
  en: (name) => (name ? `Hello, ${name}!` : "Hello!")
};

const reminder: Record<Language, (date: string, time: string) => string> = {
  hy: (date, time) =>
    `Հիշեցնում եմ, որ ${date}, ժամը ${time}-ին Դուք գրանցված եք ընդունելության։ Խնդրում եմ հաստատել, որ կգաք։`,
  ru: (date, time) => `Напоминаю, что вы записаны на приём ${date} в ${time}. Пожалуйста, подтвердите, что придёте.`,
  en: (date, time) => `Just a reminder that you have an appointment on ${date} at ${time}. Please confirm that you'll come.`
};

const birthday: Record<Language, string> = {
  hy: "Շնորհավորում եմ Ձեր ծննդյան օրը։ Մաղթում եմ առողջություն, գեղեցկություն և լավ տրամադրություն։",
  ru: "Поздравляю вас с днём рождения! Желаю здоровья, красоты и отличного настроения.",
  en: "Happy birthday! Wishing you good health, beauty and a great mood."
};

/** The ready text of a template in the client's language ("" for free text). */
export function whatsappTemplateText(
  template: WhatsAppTemplate,
  language: Language,
  input: WhatsAppTextInput = {}
): string {
  const hello = greeting[language](input.name?.trim() ?? "");
  if (template === "reminder") {
    return input.date && input.time ? `${hello} ${reminder[language](input.date, input.time)}` : hello;
  }
  if (template === "birthday") {
    return `${hello} ${birthday[language]}`;
  }
  return "";
}
