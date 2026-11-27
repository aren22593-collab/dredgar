import { randomUUID } from "node:crypto";
import type { Language } from "@/data/translations";
import type { MessageChannel } from "@/types/domain";
import type { SmsTemplateVariables, SmsType } from "@/types/sms";
import { getSmsProviderName, isMockProvider, resolveSmsProvider } from "@/lib/sms/providers";
import {
  attendanceButtonLabels,
  attendanceCallback,
  attendanceKeyboard,
  isClientBotConfigured,
  sendClientTelegramMessage
} from "@/lib/telegram/clientBot";
import {
  isWhatsAppAutoEnabled,
  isWhatsAppConfigured,
  isWhatsAppWindowOpen,
  sendWhatsAppButtons,
  sendWhatsAppTemplate,
  sendWhatsAppText,
  whatsappConfig
} from "@/lib/whatsapp/cloudApi";
import { MESSAGE_CHANNELS } from "./channels";

/**
 * One interface for every message channel, and a registry that picks the
 * provider for a channel:
 * - SMS: mock (log only) or the doctor's Android phone as a gateway;
 * - Telegram: the clinic's client bot (TELEGRAM_CLIENT_BOT_TOKEN);
 * - WhatsApp: the Cloud API (WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID).
 * A channel without its keys gets a demo provider that only writes to the
 * log. When a real provider cannot reach the client, the message falls back
 * to SMS (see smsService.fallbackToSms).
 */

export type MessagePayload = {
  to: string;
  message: string;
  type: SmsType;
  clientId?: string;
  bookingId?: string;
  language?: Language;
  variables?: Partial<SmsTemplateVariables>;
  /** "attendance": add "I'll come / I can't come" buttons. */
  interactive?: "attendance";
  /** Telegram: the client's chat with the client bot, when connected. */
  telegramChatId?: string;
  /** WhatsApp: the client's last message, for the 24-hour free-text window. */
  whatsappLastInboundAt?: string;
};

export type MessageSendResult =
  | { success: true; providerMessageId?: string; providerResponse?: string }
  | {
      success: false;
      error: string;
      providerResponse?: string;
      /** Retrying will not help: fall back to SMS right away. */
      permanent?: boolean;
    };

export interface MessageProvider {
  readonly channel: MessageChannel;
  readonly name: string;
  /** True only when the provider really delivers messages. */
  readonly canDeliver: boolean;
  /**
   * True for providers that only write to the log (mock SMS, demo channels).
   * They are always safe to "send" through, so the queue does not pile up.
   */
  readonly logOnly: boolean;
  send(payload: MessagePayload): Promise<MessageSendResult>;
}

export class DemoChannelProvider implements MessageProvider {
  readonly canDeliver = false;
  readonly logOnly = true;
  readonly name: string;

  constructor(readonly channel: MessageChannel) {
    this.name = `${channel}-demo`;
  }

  async send(payload: MessagePayload): Promise<MessageSendResult> {
    console.info(`[DemoChannelProvider:${this.channel}] (not actually sent)`, {
      to: payload.to,
      type: payload.type,
      message: payload.message,
      buttons: payload.interactive ?? null
    });

    return {
      success: true,
      providerMessageId: `demo_${randomUUID()}`,
      providerResponse: `demo: ${this.channel} is not connected, message only logged`
    };
  }
}

const smsProvider = (): MessageProvider => {
  const provider = resolveSmsProvider();
  return {
    channel: "sms",
    name: provider.name,
    canDeliver: provider.canDeliver,
    logOnly: isMockProvider(),
    send: (payload) => provider.send(payload)
  };
};

const telegramProvider: MessageProvider = {
  channel: "telegram",
  name: "telegram-bot",
  canDeliver: true,
  logOnly: false,
  async send(payload) {
    if (!payload.telegramChatId) {
      // The client never opened the bot link: a bot cannot write first.
      return { success: false, permanent: true, error: "Client has not connected the Telegram bot" };
    }

    const result = await sendClientTelegramMessage(
      payload.telegramChatId,
      payload.message,
      payload.interactive === "attendance" && payload.bookingId
        ? attendanceKeyboard(payload.bookingId, payload.language ?? "hy")
        : undefined
    );

    if (result.ok) {
      return { success: true, providerMessageId: String(result.result?.message_id ?? "") };
    }
    return {
      success: false,
      // 400/403: chat not found or the client blocked the bot.
      permanent: result.status === 400 || result.status === 403,
      error: `Telegram: ${result.description ?? "send failed"}`
    };
  }
};

const whatsappProvider: MessageProvider = {
  channel: "whatsapp",
  name: "whatsapp-cloud",
  canDeliver: true,
  logOnly: false,
  async send(payload) {
    const { templates } = whatsappConfig();
    const language = payload.language ?? "hy";
    const variables = payload.variables ?? {};
    const windowOpen = isWhatsAppWindowOpen(payload.whatsappLastInboundAt);
    let result;

    if (payload.interactive === "attendance" && payload.bookingId) {
      const yes = `${attendanceCallback.yes}:${payload.bookingId}`;
      const no = `${attendanceCallback.no}:${payload.bookingId}`;
      if (templates.reminder) {
        result = await sendWhatsAppTemplate({
          to: payload.to,
          name: templates.reminder,
          language,
          bodyParameters: [variables.clientName ?? "", variables.date ?? "", variables.time ?? ""],
          quickReplyPayloads: [yes, no]
        });
      } else if (windowOpen) {
        const labels = attendanceButtonLabels(language);
        result = await sendWhatsAppButtons(payload.to, payload.message, [
          { id: yes, title: labels.yes },
          { id: no, title: labels.no }
        ]);
      } else {
        return {
          success: false,
          permanent: true,
          error: "WhatsApp reminder template is not configured (WHATSAPP_TEMPLATE_REMINDER)"
        };
      }
    } else if (payload.type === "birthday" && templates.birthday && !windowOpen) {
      result = await sendWhatsAppTemplate({
        to: payload.to,
        name: templates.birthday,
        language,
        bodyParameters: [
          variables.clientName ?? "",
          variables.discount ?? "",
          variables.validUntil ?? ""
        ]
      });
    } else if (!windowOpen && templates.generic) {
      result = await sendWhatsAppTemplate({
        to: payload.to,
        name: templates.generic,
        language,
        bodyParameters: [payload.message]
      });
    } else if (!windowOpen) {
      // Free text outside the 24-hour window is always refused by Meta: go
      // to SMS right away instead of waiting for the failed-status webhook.
      return {
        success: false,
        permanent: true,
        error: "WhatsApp: the 24-hour window is closed and no template is set (WHATSAPP_TEMPLATE_GENERIC)"
      };
    } else {
      result = await sendWhatsAppText(payload.to, payload.message);
    }

    return result.success
      ? { success: true, providerMessageId: result.messageId, providerResponse: result.raw }
      : { success: false, permanent: result.permanent, error: result.error, providerResponse: result.raw };
  }
};

export function getChannelProvider(channel: MessageChannel): MessageProvider {
  if (channel === "sms") {
    return smsProvider();
  }
  if (channel === "telegram") {
    return isClientBotConfigured() ? telegramProvider : new DemoChannelProvider("telegram");
  }
  return isWhatsAppAutomatic() ? whatsappProvider : new DemoChannelProvider("whatsapp");
}

/** Automatic WhatsApp is on only with the flag AND the Cloud API keys. */
export const isWhatsAppAutomatic = () => isWhatsAppAutoEnabled() && isWhatsAppConfigured();

/**
 * The channel an automatic message really goes by. WhatsApp is manual only
 * (November 2026), so a client who chose WhatsApp gets the automatic message
 * as an SMS. The client keeps WhatsApp as the chosen channel.
 */
export const automaticChannel = (channel: MessageChannel): MessageChannel =>
  channel === "whatsapp" && !isWhatsAppAutomatic() ? "sms" : channel;

export type ChannelStatus = {
  channel: MessageChannel;
  provider: string;
  /** A real provider is connected and can deliver. */
  connected: boolean;
};

/** What the admin shows per channel. */
export const channelStatuses = (): ChannelStatus[] =>
  MESSAGE_CHANNELS.map((channel) => {
    const provider = getChannelProvider(channel);
    return {
      channel,
      provider: channel === "sms" ? getSmsProviderName() : provider.name,
      connected: provider.canDeliver
    };
  });
