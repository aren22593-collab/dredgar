import { randomBytes } from "node:crypto";
import type { Language } from "@/data/translations";

/**
 * The clinic's second Telegram bot - the one CLIENTS talk to (the doctor's
 * bot is separate, see sendBookingRequestMessage). A client connects it by
 * opening t.me/<bot>?start=<code> after booking; from then on reminders come
 * there with "I'll come / I can't come" buttons. A bot can never write first,
 * so a client who did not open the link gets SMS instead.
 */

export const clientBotConfig = () => ({
  token: (process.env.TELEGRAM_CLIENT_BOT_TOKEN ?? "").trim(),
  username: (process.env.TELEGRAM_CLIENT_BOT_USERNAME ?? "").trim().replace(/^@/, ""),
  webhookSecret: (process.env.TELEGRAM_CLIENT_WEBHOOK_SECRET ?? "").trim()
});

export const isClientBotConfigured = () => Boolean(clientBotConfig().token);

/** One-time code for the bot link: 24 URL-safe characters (Telegram allows up to 64). */
export const createTelegramLinkToken = () => randomBytes(18).toString("base64url");

/** The link a client opens to connect the bot, or undefined when no bot is set up. */
export function telegramBotLink(token: string): string | undefined {
  const { username } = clientBotConfig();
  return username ? `https://t.me/${username}?start=${token}` : undefined;
}

export const attendanceCallback = {
  yes: "att:y",
  no: "att:n"
} as const;

/** "att:y:<bookingId>" -> { answer, bookingId }; anything else -> null. */
export function parseAttendanceCallback(
  data: string
): { answer: "yes" | "no"; bookingId: string } | null {
  const match = /^att:([yn]):(.+)$/.exec(data);
  if (!match) {
    return null;
  }
  return { answer: match[1] === "y" ? "yes" : "no", bookingId: match[2] };
}

const buttonLabels: Record<Language, { yes: string; no: string }> = {
  hy: { yes: "✅ Կգամ", no: "❌ Չեմ գա" },
  ru: { yes: "✅ Приду", no: "❌ Не приду" },
  en: { yes: "✅ I'll come", no: "❌ I can't come" }
};

export const attendanceButtonLabels = (language: Language) => buttonLabels[language] ?? buttonLabels.hy;

export const attendanceKeyboard = (bookingId: string, language: Language) => {
  const labels = attendanceButtonLabels(language);
  return {
    inline_keyboard: [
      [
        { text: labels.yes, callback_data: `${attendanceCallback.yes}:${bookingId}` },
        { text: labels.no, callback_data: `${attendanceCallback.no}:${bookingId}` }
      ]
    ]
  };
};

type TelegramApiResult = {
  ok?: boolean;
  result?: { message_id?: number };
  error_code?: number;
  description?: string;
};

/** Calls the client bot's API. Never throws: network errors come back as ok=false. */
export async function callClientBot(
  method: string,
  body: Record<string, unknown>
): Promise<TelegramApiResult & { status: number }> {
  const { token } = clientBotConfig();

  if (!token) {
    console.info(`[MockClientTelegram] ${method}`, body);
    return { ok: true, status: 200, result: { message_id: 0 } };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000)
    });
    const data = (await response.json().catch(() => ({}))) as TelegramApiResult;
    return { ...data, status: response.status };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      description: error instanceof Error ? error.message : "network error"
    };
  }
}

export const sendClientTelegramMessage = (
  chatId: string,
  text: string,
  replyMarkup?: unknown
) =>
  callClientBot("sendMessage", {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {})
  });
