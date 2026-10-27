import { appRepository } from "@/lib/repositories/appRepository";
import { clinicTemplateVariables } from "@/lib/settings/clinicProfile";
import { canReceiveMarketing, enqueueSms, messageLanguage } from "@/lib/sms/smsService";
import { renderTemplateBody } from "@/lib/sms/templates";
import type { AppData, Client, MessageChannel } from "@/types/domain";
import type { SmsQueueItem } from "@/types/sms";

/**
 * A message the doctor writes to several clients from the Clients page. Each
 * client gets it through the channel they chose (Telegram / WhatsApp / SMS).
 * When that channel cannot deliver (the client never opened the Telegram bot,
 * WhatsApp's 24-hour window is closed, the channel failed for good, or it is
 * not connected) the message goes out as an SMS instead - the queue already
 * does this (fallbackToSms). The result says, per client, what happened.
 *
 * "offer": news and offers - only clients who agreed to offers (and are not
 * blacklisted), the same rule as birthday greetings. "info": something the
 * client needs to know (the clinic is closed, a new address) - everyone.
 */

export type GroupMessagePurpose = "offer" | "info";

export type GroupDeliveryStatus =
  /** Delivered by the client's own channel. */
  | "sent"
  /** That channel could not deliver; sent as SMS. */
  | "sent_sms_fallback"
  /** Waiting: quiet hours, or sending is switched off (Messages -> Settings). */
  | "queued"
  /** Failed now; the queue tries again a few times. */
  | "retrying"
  | "failed"
  | "skipped_no_consent"
  | "skipped_invalid_phone"
  | "skipped_archived"
  | "not_found";

export type GroupDeliveryResult = {
  clientId: string;
  clientName: string;
  /** The channel the client chose. */
  channel: MessageChannel;
  /** The channel that carried (or will carry) the message. */
  deliveredBy?: MessageChannel;
  status: GroupDeliveryStatus;
  scheduledAt?: string;
  error?: string;
};

/** Upper limit per request; the admin page sends larger groups in chunks. */
export const GROUP_MESSAGE_CHUNK = 25;
export const GROUP_MESSAGE_MAX_LENGTH = 1000;

/** What happened to a queue item (and its SMS fallback, if any). */
export function deliveryOutcome(
  item: SmsQueueItem,
  queue: SmsQueueItem[]
): Pick<GroupDeliveryResult, "status" | "deliveredBy" | "scheduledAt" | "error"> {
  const channel = item.channel ?? "sms";
  const fallback = item.fallbackItemId ? queue.find((entry) => entry.id === item.fallbackItemId) : undefined;

  if (fallback) {
    const outcome = deliveryOutcome(fallback, queue);
    return {
      ...outcome,
      status: outcome.status === "sent" ? "sent_sms_fallback" : outcome.status,
      deliveredBy: "sms",
      // Why the client's own channel did not work.
      error: outcome.status === "sent" ? item.lastError : outcome.error ?? item.lastError
    };
  }
  if (item.status === "sent") {
    return { status: "sent", deliveredBy: channel };
  }
  if (item.status === "scheduled") {
    return { status: "queued", deliveredBy: channel, scheduledAt: item.scheduledAt };
  }
  if (item.status === "failed") {
    return { status: item.nextAttemptAt ? "retrying" : "failed", deliveredBy: channel, error: item.lastError };
  }
  return { status: "failed", deliveredBy: channel, error: item.lastError ?? item.status };
}

const nameOf = (client: Client) => client.fullName || [client.firstName, client.lastName].filter(Boolean).join(" ");

export async function sendGroupMessage(params: {
  clientIds: string[];
  text: string;
  purpose: GroupMessagePurpose;
}): Promise<GroupDeliveryResult[]> {
  const data: AppData = await appRepository.getData();
  const byId = new Map(data.clients.map((client) => [client.id, client]));
  const results: GroupDeliveryResult[] = [];

  for (const clientId of [...new Set(params.clientIds)]) {
    const client = byId.get(clientId);
    if (!client) {
      results.push({ clientId, clientName: "", channel: "sms", status: "not_found" });
      continue;
    }
    const channel = client.preferredChannel ?? "sms";
    const base = { clientId, clientName: nameOf(client), channel };

    if (client.archivedAt) {
      results.push({ ...base, status: "skipped_archived" });
      continue;
    }
    if (params.purpose === "offer" && !canReceiveMarketing(client)) {
      results.push({ ...base, status: "skipped_no_consent" });
      continue;
    }

    const language = messageLanguage(client);
    // {{clientName}} and the clinic variables work in the doctor's text too.
    const message = renderTemplateBody(params.text, {
      ...clinicTemplateVariables(data.settings, language),
      clientName: client.firstName || client.fullName
    });
    const outcome = await enqueueSms(
      {
        type: "group_message",
        channel,
        phone: client.normalizedPhone || client.phone,
        message,
        clientId,
        dedupe: false,
        language
      },
      data.settings
    );

    if (!outcome.item) {
      results.push({ ...base, status: "skipped_invalid_phone" });
      continue;
    }
    const queue = (await appRepository.getData()).smsQueue;
    const item = queue.find((entry) => entry.id === outcome.item!.id) ?? outcome.item;
    results.push({ ...base, ...deliveryOutcome(item, queue) });
  }

  return results;
}
