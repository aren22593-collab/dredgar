import { bookingUrl } from "@/lib/links/publicLinks";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { appRepository } from "@/lib/repositories/appRepository";
import { clinicTemplateVariables } from "@/lib/settings/clinicProfile";
import { enqueueSms } from "@/lib/sms/smsService";
import { renderMessage } from "@/lib/sms/templates";
import type { AppData, Client } from "@/types/domain";

/**
 * A client answered an SMS from the clinic with free text (not "1" / "2", not
 * a reason, not STOP): they get one SMS in Armenian with the booking link.
 *
 *  - only numbers the app has sent an SMS to (the gateway phone also gets
 *    the doctor's private SMS, bank codes, adverts...);
 *  - at most once per number in 24 hours, reserved inside the data write, so
 *    two messages at once or an auto-responder on the other side cannot make
 *    a loop;
 *  - nothing without PUBLIC_SITE_URL (there is no link to send).
 */

export const AUTO_REPLY_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type AutoReplySkipReason =
  | "invalid_sender"
  | "no_booking_link"
  | "not_our_contact"
  | "already_replied";

/** Whether the app has ever sent an SMS to this (normalized) number. */
export const hasSentSmsTo = (data: Pick<AppData, "smsLogs" | "smsQueue">, normalizedPhone: string) =>
  data.smsLogs.some(
    (log) => log.status === "sent" && (log.channel ?? "sms") === "sms" && normalizePhoneNumber(log.phone) === normalizedPhone
  ) ||
  data.smsQueue.some(
    (item) => item.status === "sent" && (item.channel ?? "sms") === "sms" && normalizePhoneNumber(item.phone) === normalizedPhone
  );

export const repliedRecently = (
  replies: Record<string, string> | undefined,
  normalizedPhone: string,
  now: Date
) => {
  const last = replies?.[normalizedPhone];
  return Boolean(last && now.getTime() - new Date(last).getTime() < AUTO_REPLY_INTERVAL_MS);
};

/** Entries younger than 24 hours (the map never grows without bound). */
export const pruneReplies = (replies: Record<string, string> | undefined, now: Date) =>
  Object.fromEntries(
    Object.entries(replies ?? {}).filter(([, at]) => now.getTime() - new Date(at).getTime() < AUTO_REPLY_INTERVAL_MS)
  );

export async function sendBookingLinkAutoReply(params: {
  sender: string;
  client?: Client;
  now?: Date;
}): Promise<{ sent: true } | { sent: false; reason: AutoReplySkipReason }> {
  const now = params.now ?? new Date();
  const normalizedPhone = normalizePhoneNumber(params.sender);
  if (!normalizedPhone) {
    return { sent: false, reason: "invalid_sender" };
  }
  const link = bookingUrl();
  if (!link) {
    console.info("[sms auto-reply] skipped: PUBLIC_SITE_URL is not set");
    return { sent: false, reason: "no_booking_link" };
  }

  let skip: AutoReplySkipReason | null = null;
  await appRepository.updateData((data) => {
    if (!hasSentSmsTo(data, normalizedPhone)) {
      skip = "not_our_contact";
      return data;
    }
    if (repliedRecently(data.schedulerState.smsAutoReplyAt, normalizedPhone, now)) {
      skip = "already_replied";
      return data;
    }
    return {
      ...data,
      schedulerState: {
        ...data.schedulerState,
        smsAutoReplyAt: { ...pruneReplies(data.schedulerState.smsAutoReplyAt, now), [normalizedPhone]: now.toISOString() }
      }
    };
  });
  if (skip) {
    return { sent: false, reason: skip };
  }

  try {
    await enqueueAutoReply(normalizedPhone, link, params.client);
  } catch (error) {
    // Not queued: free the day's slot so the next SMS from this number is answered.
    await appRepository.updateData((current) => {
      const replies = { ...(current.schedulerState.smsAutoReplyAt ?? {}) };
      if (replies[normalizedPhone] !== now.toISOString()) {
        return current;
      }
      delete replies[normalizedPhone];
      return { ...current, schedulerState: { ...current.schedulerState, smsAutoReplyAt: replies } };
    });
    throw error;
  }
  return { sent: true };
}

async function enqueueAutoReply(normalizedPhone: string, link: string, client?: Client) {
  const data = await appRepository.getData();
  // Always Armenian (the owner's choice); the doctor can edit the text in Messages.
  const variables = { ...clinicTemplateVariables(data.settings, "hy"), bookingLink: link };
  await enqueueSms(
    {
      type: "sms_auto_reply",
      channel: "sms",
      phone: normalizedPhone,
      message: renderMessage(data.smsTemplates, { type: "sms_auto_reply", language: "hy", variables }),
      clientId: client?.id,
      dedupe: false,
      // An answer to what the client just wrote.
      ignoreQuietHours: true,
      language: "hy",
      variables
    },
    data.settings
  );
}
