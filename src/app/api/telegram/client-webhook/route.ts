import { type NextRequest, NextResponse } from "next/server";
import { answerAttendance, handleIncomingText } from "@/lib/attendance/attendance";
import { appRepository } from "@/lib/repositories/appRepository";
import { timingSafeEqualStrings } from "@/lib/security/timingSafeCompare";
import { sendClientMessage } from "@/lib/sms/smsService";
import { renderMessage } from "@/lib/sms/templates";
import {
  callClientBot,
  clientBotConfig,
  parseAttendanceCallback,
  sendClientTelegramMessage
} from "@/lib/telegram/clientBot";
import { linkTelegramChat } from "@/lib/telegram/clientLink";
import { handleUnknownClientMessage, handleMarketingStop } from "@/lib/messaging/incoming";
import { clinicTemplateVariables } from "@/lib/settings/clinicProfile";
import type { Language } from "@/data/translations";

export const runtime = "nodejs";

/**
 * Webhook of the clinic's CLIENT bot (TELEGRAM_CLIENT_BOT_TOKEN): /start with
 * the code from the booking link connects the client, the "I'll come / I
 * can't come" buttons answer the reminder, any other text is a reply (reason,
 * STOP) or is forwarded to the doctor. Telegram must send the secret from
 * TELEGRAM_CLIENT_WEBHOOK_SECRET; without it every update is rejected.
 */

type TelegramUpdate = {
  message?: { chat?: { id?: number | string }; text?: string };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat?: { id?: number | string }; message_id?: number };
  };
};

const thanks: Record<Language, { yes: string; no: string; closed: string }> = {
  hy: { yes: "Շնորհակալություն։", no: "Գրանցումը չեղարկվեց։", closed: "Այս գրանցումն արդեն փոփոխվել է։" },
  ru: { yes: "Спасибо!", no: "Запись отменена.", closed: "Эта запись уже изменена." },
  en: { yes: "Thank you!", no: "The booking is cancelled.", closed: "This booking has already changed." }
};

const unauthorized = () =>
  NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

export async function POST(request: NextRequest) {
  const { webhookSecret } = clientBotConfig();
  const received = request.headers.get("x-telegram-bot-api-secret-token");

  if (!webhookSecret || !received || !timingSafeEqualStrings(received, webhookSecret)) {
    console.warn("[telegram/client-webhook] rejected: missing or invalid secret token");
    return unauthorized();
  }

  const update = (await request.json().catch(() => ({}))) as TelegramUpdate;

  try {
    if (update.callback_query) {
      await handleCallback(update.callback_query);
    } else if (update.message?.text && update.message.chat?.id !== undefined) {
      await handleMessage(String(update.message.chat.id), update.message.text);
    }
  } catch (error) {
    // Answer 200 anyway: Telegram would resend the same update again and again.
    console.error("[telegram/client-webhook] update failed", {
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }

  return NextResponse.json({ success: true });
}

async function handleCallback(callback: NonNullable<TelegramUpdate["callback_query"]>) {
  const parsed = parseAttendanceCallback(callback.data ?? "");
  const chatId = callback.message?.chat?.id !== undefined ? String(callback.message.chat.id) : "";
  const data = await appRepository.getData();
  const booking = parsed ? data.bookings.find((item) => item.id === parsed.bookingId) : undefined;
  const client = booking?.clientId
    ? data.clients.find((item) => item.id === booking.clientId)
    : undefined;
  const language = client?.language ?? "hy";

  // Only the client of this booking, in their own chat, can answer.
  if (!parsed || !booking || !client || !chatId || client.telegramChatId !== chatId) {
    await callClientBot("answerCallbackQuery", {
      callback_query_id: callback.id,
      text: thanks[language].closed
    });
    return;
  }

  const result = await answerAttendance({
    bookingId: booking.id,
    answer: parsed.answer,
    channel: "telegram"
  });
  const text =
    result.outcome === "confirmed"
      ? thanks[language].yes
      : result.outcome === "declined"
        ? thanks[language].no
        : thanks[language].closed;

  await callClientBot("answerCallbackQuery", { callback_query_id: callback.id, text });
  // The buttons go away once answered.
  if (callback.message?.message_id) {
    await callClientBot("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: callback.message.message_id,
      reply_markup: { inline_keyboard: [] }
    });
  }
}

async function handleMessage(chatId: string, text: string) {
  const trimmed = text.trim();

  if (trimmed.startsWith("/start")) {
    const token = trimmed.split(/\s+/)[1] ?? "";
    const client = await linkTelegramChat(token, chatId);
    if (client) {
      await sendClientMessage({
        type: "telegram_linked",
        client,
        channel: "telegram",
        ignoreQuietHours: true,
        dedupe: false
      });
      return;
    }
    const data = await appRepository.getData();
    if (!data.clients.some((item) => item.telegramChatId === chatId)) {
      // We do not know who this is, so the hint goes in all three languages.
      const startHelp = (["hy", "ru", "en"] as const)
        .map((language) =>
          renderMessage(data.smsTemplates, {
            type: "telegram_start_help",
            language,
            variables: clinicTemplateVariables(data.settings, language)
          })
        )
        .join("\n\n");
      await sendClientTelegramMessage(chatId, startHelp);
    }
    return;
  }

  const result = await handleIncomingText({
    channel: "telegram",
    telegramChatId: chatId,
    text: trimmed,
    onStop: handleMarketingStop("telegram")
  });

  if (result.handled === "none") {
    await handleUnknownClientMessage({ channel: "telegram", text: trimmed, client: result.client, sender: chatId });
  }
}
