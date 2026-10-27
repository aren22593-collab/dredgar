import { type NextRequest, NextResponse } from "next/server";
import { handleIncomingText } from "@/lib/attendance/attendance";
import { handleMarketingStop, handleUnknownClientMessage } from "@/lib/messaging/incoming";
import { sendBookingLinkAutoReply } from "@/lib/messaging/smsAutoReply";
import { appRepository } from "@/lib/repositories/appRepository";
import { smsRepository } from "@/lib/repositories/smsRepository";
import { isValidSmsGateSignature } from "@/lib/sms/gatewaySignature";

export const runtime = "nodejs";

/**
 * Webhook of "SMS Gateway for Android" (the doctor's phone): incoming SMS
 * ("1" / "2" answers, reasons, STOP, other text -> booking-link auto-reply)
 * and failed deliveries. Requests must be
 * signed with SMSGATE_WEBHOOK_SIGNING_KEY: X-Signature = hex HMAC-SHA256 of
 * (raw body + X-Timestamp); older than 5 minutes is rejected.
 */

type SmsGateEvent = {
  event?: string;
  payload?: {
    message?: string;
    sender?: string;
    phoneNumber?: string;
    messageId?: string;
    id?: string;
    reason?: string;
  };
};

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const key = (process.env.SMSGATE_WEBHOOK_SIGNING_KEY ?? "").trim();

  if (
    !isValidSmsGateSignature(
      raw,
      request.headers.get("x-timestamp"),
      request.headers.get("x-signature"),
      key
    )
  ) {
    console.warn("[sms/webhook] rejected: missing or invalid signature");
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  let body: SmsGateEvent;
  try {
    body = JSON.parse(raw) as SmsGateEvent;
  } catch {
    return NextResponse.json({ success: true });
  }

  try {
    if (body.event === "sms:received") {
      const phone = body.payload?.sender ?? body.payload?.phoneNumber ?? "";
      const text = body.payload?.message ?? "";
      if (phone && text.trim()) {
        const result = await handleIncomingText({
          channel: "sms",
          phone,
          text,
          onStop: handleMarketingStop("sms")
        });
        if (result.handled === "none") {
          // Free text: one SMS with the booking link (max once a day per
          // number), and the message itself goes to the doctor's bot.
          const reply = await sendBookingLinkAutoReply({ sender: phone, client: result.client }).catch(
            (error: unknown) => ({ sent: false, reason: error instanceof Error ? error.message : "failed" })
          );
          console.info("[sms/webhook] auto-reply", reply);
          await handleUnknownClientMessage({ channel: "sms", text, client: result.client, sender: phone });
        }
      }
    } else if (body.event === "sms:failed") {
      const messageId = body.payload?.messageId ?? body.payload?.id;
      const { smsQueue } = await appRepository.getData();
      const item = messageId ? smsQueue.find((entry) => entry.providerMessageId === messageId) : undefined;
      if (item) {
        await smsRepository.updateQueueItem(item.id, {
          status: "failed",
          lastError: `SMS not delivered: ${body.payload?.reason ?? "unknown reason"}`
        });
      }
    }
  } catch (error) {
    // The gateway retries on errors; a processing bug must not cause a storm.
    console.error("[sms/webhook] event failed", {
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }

  return NextResponse.json({ success: true });
}
