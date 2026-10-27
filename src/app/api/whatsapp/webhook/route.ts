import { type NextRequest, NextResponse } from "next/server";
import { answerAttendance, handleIncomingText } from "@/lib/attendance/attendance";
import { handleMarketingStop, handleUnknownClientMessage } from "@/lib/messaging/incoming";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { appRepository } from "@/lib/repositories/appRepository";
import { timingSafeEqualStrings } from "@/lib/security/timingSafeCompare";
import { fallbackToSms } from "@/lib/sms/smsService";
import { parseAttendanceCallback } from "@/lib/telegram/clientBot";
import { isValidWhatsAppSignature, whatsappConfig } from "@/lib/whatsapp/cloudApi";

export const runtime = "nodejs";

/**
 * WhatsApp Cloud API webhook.
 * GET: Meta checks the URL once (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN).
 * POST: incoming messages (button taps on the reminder, text replies) and
 * delivery statuses; a failed delivery falls back to SMS. Every POST must be
 * signed with WHATSAPP_APP_SECRET (X-Hub-Signature-256), otherwise rejected.
 */

type WhatsAppMessage = {
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { payload?: string; text?: string };
  interactive?: { button_reply?: { id?: string; title?: string } };
};

type WhatsAppStatus = {
  id?: string;
  status?: string;
  errors?: Array<{ code?: number; title?: string }>;
};

type WhatsAppWebhookBody = {
  entry?: Array<{
    changes?: Array<{ value?: { messages?: WhatsAppMessage[]; statuses?: WhatsAppStatus[] } }>;
  }>;
};

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const { verifyToken } = whatsappConfig();
  const token = params.get("hub.verify_token") ?? "";

  if (
    params.get("hub.mode") === "subscribe" &&
    verifyToken &&
    timingSafeEqualStrings(token, verifyToken)
  ) {
    return new NextResponse(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return NextResponse.json({ success: false }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const { appSecret } = whatsappConfig();

  if (!isValidWhatsAppSignature(raw, request.headers.get("x-hub-signature-256"), appSecret)) {
    console.warn("[whatsapp/webhook] rejected: missing or invalid signature");
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  let body: WhatsAppWebhookBody;
  try {
    body = JSON.parse(raw) as WhatsAppWebhookBody;
  } catch {
    return NextResponse.json({ success: true });
  }

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        await safely("message", () => handleMessage(message));
      }
      for (const status of change.value?.statuses ?? []) {
        await safely("status", () => handleStatus(status));
      }
    }
  }

  // Always 200 for signed requests: Meta retries anything else.
  return NextResponse.json({ success: true });
}

async function safely(what: string, run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    console.error(`[whatsapp/webhook] ${what} failed`, {
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
}

async function handleMessage(message: WhatsAppMessage) {
  const phone = normalizePhoneNumber(`+${message.from ?? ""}`);
  if (!phone) {
    return;
  }

  // The client wrote: free text is allowed for the next 24 hours.
  const now = new Date().toISOString();
  await appRepository.updateData((data) => ({
    ...data,
    clients: data.clients.map((client) =>
      client.normalizedPhone === phone ? { ...client, whatsappLastInboundAt: now } : client
    )
  }));

  const payload = message.button?.payload ?? message.interactive?.button_reply?.id ?? "";
  const answer = parseAttendanceCallback(payload);
  if (answer) {
    const booking = await appRepository.getBooking(answer.bookingId);
    // Only the phone the reminder went to can answer it.
    if (booking && normalizePhoneNumber(booking.phone) === phone) {
      await answerAttendance({ bookingId: booking.id, answer: answer.answer, channel: "whatsapp" });
    }
    return;
  }

  const text = message.text?.body ?? message.button?.text ?? "";
  if (!text.trim()) {
    return;
  }

  const result = await handleIncomingText({
    channel: "whatsapp",
    phone,
    text,
    onStop: handleMarketingStop("whatsapp")
  });
  if (result.handled === "none") {
    await handleUnknownClientMessage({ channel: "whatsapp", text, client: result.client, sender: phone });
  }
}

async function handleStatus(status: WhatsAppStatus) {
  if (status.status !== "failed" || !status.id) {
    return;
  }

  const { smsQueue } = await appRepository.getData();
  const item = smsQueue.find((entry) => entry.providerMessageId === status.id);
  if (item) {
    const reason = status.errors?.[0]
      ? `WhatsApp ${status.errors[0].code ?? ""}: ${status.errors[0].title ?? "delivery failed"}`
      : "WhatsApp delivery failed";
    await fallbackToSms(item.id, reason);
  }
}
