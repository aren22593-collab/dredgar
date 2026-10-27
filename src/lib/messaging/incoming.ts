import { clientsRepository } from "@/lib/repositories/clientsRepository";
import { notifyDoctorClientMessage } from "@/lib/reports/doctorReports";
import { createRateLimiter } from "@/lib/security/rateLimit";
import { sendClientMessage } from "@/lib/sms/smsService";
import type { Client, MessageChannel } from "@/types/domain";

/**
 * What happens with client messages that are not an answer to a reminder.
 */

/** "STOP": no more offers or greetings (reminders about bookings still come). */
export const handleMarketingStop = (channel: MessageChannel) => async (client: Client) => {
  // Already stopped: no second confirmation (each SMS costs, and an
  // auto-responder answering "STOP" must not start a loop).
  if (client.marketingConsent === false && client.marketingOptOutAt) {
    return;
  }
  const updated =
    (await clientsRepository.addConsents(client.id, [{ kind: "marketing", granted: false }], channel)) ??
    client;
  await sendClientMessage({
    type: "marketing_stopped",
    client: updated,
    channel,
    ignoreQuietHours: true,
    dedupe: false
  });
};

/** At most this many messages per sender an hour reach the doctor's bot (spam guard). */
const forwardLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 60 * 1000 });

/** Any other message goes to the doctor's bot, so nothing is lost silently. */
export async function handleUnknownClientMessage(params: {
  channel: MessageChannel;
  text: string;
  client?: Client;
  sender: string;
}) {
  if (!forwardLimiter.hit(`${params.channel}:${params.sender}`).allowed) {
    console.warn("[incoming] too many messages from one sender; not forwarded", { channel: params.channel });
    return;
  }
  console.info("[incoming] message from a client forwarded to the doctor", {
    channel: params.channel,
    clientId: params.client?.id ?? null,
    length: params.text.length
  });
  await notifyDoctorClientMessage(params);
}
