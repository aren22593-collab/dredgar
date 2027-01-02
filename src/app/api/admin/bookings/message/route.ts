import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { deliveryOutcome } from "@/lib/messaging/groupMessage";
import { appRepository } from "@/lib/repositories/appRepository";
import { enqueueSms, messageLanguage, renderManualReminder } from "@/lib/sms/smsService";

export const runtime = "nodejs";

const bookingMessageSchema = z.object({
  bookingId: z.string().trim().min(1).max(200),
  /** WhatsApp is manual (the doctor's own WhatsApp opens with the text), so only these two are sent here. */
  channel: z.enum(["sms", "telegram"]),
  text: z.string().trim().min(1).max(1000)
});

/**
 * The reminder text for one booking, from the stored template (Admin → SMS),
 * so the "Message the client" window offers the same words as the automatic reminder.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const bookingId = request.nextUrl.searchParams.get("bookingId")?.trim() ?? "";
    const data = await appRepository.getData();
    const booking = bookingId ? data.bookings.find((item) => item.id === bookingId) : undefined;
    if (!booking) {
      return NextResponse.json({ success: false, code: "booking_not_found", error: "Booking not found" }, { status: 404 });
    }
    return ok({ success: true, ...(await renderManualReminder(booking)) });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * The doctor writes to the client of one booking (Bookings page). Telegram
 * falls back to SMS by itself when the client never opened the bot.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const payload = bookingMessageSchema.parse(await request.json());
    const data = await appRepository.getData();
    const booking = data.bookings.find((item) => item.id === payload.bookingId);
    if (!booking) {
      return NextResponse.json({ success: false, code: "booking_not_found", error: "Booking not found" }, { status: 404 });
    }
    const client = booking.clientId ? data.clients.find((item) => item.id === booking.clientId) : undefined;
    const outcome = await enqueueSms(
      {
        type: "custom",
        channel: payload.channel,
        phone: client?.normalizedPhone || booking.phone,
        message: payload.text,
        clientId: booking.clientId,
        bookingId: booking.id,
        dedupe: false,
        language: messageLanguage(client, booking)
      },
      data.settings
    );
    await recordAudit(request, { action: "message", target: "booking", clientId: booking.clientId, details: `${booking.id} ${payload.channel}` });

    if (!outcome.item) {
      return NextResponse.json({ success: false, code: "invalid_phone", error: "Invalid phone number" }, { status: 400 });
    }
    const queue = (await appRepository.getData()).smsQueue;
    const item = queue.find((entry) => entry.id === outcome.item!.id) ?? outcome.item;
    return ok({ success: true, result: deliveryOutcome(item, queue) });
  } catch (error) {
    return errorResponse(error);
  }
}
