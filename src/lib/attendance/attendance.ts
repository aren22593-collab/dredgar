import { cancelBooking } from "@/lib/bookings/cancelBooking";
import { hasBookingStarted } from "@/lib/bookings/bookingStatus";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { notifyDoctorDeclined, notifyDoctorReason } from "@/lib/reports/doctorReports";
import { appRepository } from "@/lib/repositories/appRepository";
import { sendClientMessage } from "@/lib/sms/smsService";
import { utcToClinic } from "@/lib/time/clinicTime";
import type { AppData, Booking, BookingAttendance, Client, MessageChannel } from "@/types/domain";

/**
 * Answers to the "will you come?" reminder, from any channel: Telegram and
 * WhatsApp buttons, or an SMS reply "1" / "2". "I can't come" cancels the
 * booking at once (the time is free again) and asks for the reason; the next
 * message from the client is stored as that reason. A reminder without an
 * answer by the morning of the visit is marked "no answer".
 */

export type ReplyKind = "yes" | "no" | "stop";

const replyWords: Record<ReplyKind, string[]> = {
  yes: ["1", "да", "приду", "буду", "yes", "y", "ok", "ок", "այո", "կգամ", "ayo", "kgam"],
  no: ["2", "нет", "не приду", "не смогу", "no", "n", "ոչ", "չեմ գա", "voch", "chem ga"],
  stop: ["stop", "стоп", "отписаться", "unsubscribe", "/stop", "կանգ", "ստոպ"]
};

/** "1", "Да!", "  չեմ գա. " -> yes / no / stop; anything else -> null. */
export function parseReplyText(text: string): ReplyKind | null {
  const normalized = text
    .trim()
    .toLocaleLowerCase()
    .replace(/[.!?,;:)\s]+$/u, "")
    .replace(/\s+/g, " ");

  for (const kind of ["yes", "no", "stop"] as ReplyKind[]) {
    if (replyWords[kind].includes(normalized)) {
      return kind;
    }
  }
  return null;
}

/** A client's reason is accepted for this long after it was asked. */
export const REASON_WINDOW_MS = 48 * 60 * 60 * 1000;

const isAwaitingAnswer = (booking: Booking, now: Date) =>
  booking.status === "confirmed" &&
  (booking.attendance?.status === "awaiting" || booking.attendance?.status === "no_response") &&
  !hasBookingStarted(booking, now);

const isAwaitingReason = (booking: Booking, now: Date) =>
  booking.attendance?.status === "declined" &&
  !booking.attendance.reason &&
  Boolean(booking.attendance.reasonAskedAt) &&
  now.getTime() - Date.parse(booking.attendance.reasonAskedAt!) < REASON_WINDOW_MS;

const bookingsOfClient = (data: AppData, client: Client) =>
  data.bookings.filter(
    (booking) => booking.clientId === client.id || booking.phone === client.normalizedPhone
  );

/** The booking a "1"/"2" from this client answers: the soonest one still waiting. */
export function findBookingAwaitingAnswer(data: AppData, client: Client, now: Date) {
  return bookingsOfClient(data, client)
    .filter((booking) => isAwaitingAnswer(booking, now))
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))[0];
}

/** The cancelled booking whose reason is still expected from this client. */
export function findBookingAwaitingReason(data: AppData, client: Client, now: Date) {
  return bookingsOfClient(data, client)
    .filter((booking) => isAwaitingReason(booking, now))
    .sort((a, b) =>
      (b.attendance?.reasonAskedAt ?? "").localeCompare(a.attendance?.reasonAskedAt ?? "")
    )[0];
}

export type AttendanceResult =
  | { outcome: "confirmed" | "declined"; booking: Booking }
  | { outcome: "already_answered" | "too_late" | "not_allowed"; booking: Booking }
  | { outcome: "not_found" };

/** Doctor notifications must never undo the client's answer. */
const notifySafely = async (what: string, run: () => Promise<void>, booking: Booking) => {
  try {
    await run();
  } catch (error) {
    console.warn(`[attendance] doctor notification "${what}" failed`, {
      bookingId: booking.id,
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

/** Records "I'll come" / "I can't come" for a booking and answers the client in `channel`. */
export async function answerAttendance(params: {
  bookingId: string;
  answer: "yes" | "no";
  channel: MessageChannel;
  now?: Date;
}): Promise<AttendanceResult> {
  const now = params.now ?? new Date();
  const booking = await appRepository.getBooking(params.bookingId);

  if (!booking) {
    return { outcome: "not_found" };
  }

  if (booking.attendance?.status === "declined" || booking.attendance?.status === "confirmed") {
    if (booking.attendance.status === (params.answer === "yes" ? "confirmed" : "declined")) {
      return { outcome: "already_answered", booking };
    }
  }

  if (booking.status !== "confirmed") {
    return { outcome: booking.status === "cancelled" ? "already_answered" : "not_allowed", booking };
  }

  if (hasBookingStarted(booking, now)) {
    return { outcome: "too_late", booking };
  }

  const answeredAt = now.toISOString();
  const attendance: BookingAttendance = {
    status: params.answer === "yes" ? "confirmed" : "declined",
    askedAt: booking.attendance?.askedAt ?? answeredAt,
    answeredAt,
    channel: params.channel
  };

  if (params.answer === "yes") {
    const updated = (await appRepository.updateBooking(booking.id, { attendance })) ?? booking;
    await sendClientMessage({
      type: "attendance_confirmed",
      booking: updated,
      channel: params.channel,
      ignoreQuietHours: true,
      dedupe: false
    });
    return { outcome: "confirmed", booking: updated };
  }

  // "I can't come": the time is freed right away; the reason comes next.
  const { booking: cancelled } = await cancelBooking(booking.id, {
    cancelledBy: "client",
    notifyClient: false,
    patch: { attendance: { ...attendance, reasonAskedAt: answeredAt } }
  });
  await sendClientMessage({
    type: "attendance_ask_reason",
    booking: cancelled,
    channel: params.channel,
    ignoreQuietHours: true,
    dedupe: false
  });
  await notifySafely("declined", () => notifyDoctorDeclined(cancelled), cancelled);
  return { outcome: "declined", booking: cancelled };
}

/** Stores the client's text as the reason for the booking they just cancelled. */
export async function recordDeclineReason(params: {
  booking: Booking;
  text: string;
  channel: MessageChannel;
  now?: Date;
}): Promise<Booking> {
  const now = params.now ?? new Date();
  const reason = params.text.trim().slice(0, 500);
  const updated =
    (await appRepository.updateBooking(params.booking.id, {
      cancellationReason: reason,
      attendance: {
        ...(params.booking.attendance as BookingAttendance),
        reason,
        reasonAt: now.toISOString()
      }
    })) ?? params.booking;

  await sendClientMessage({
    type: "attendance_reason_thanks",
    booking: updated,
    channel: params.channel,
    ignoreQuietHours: true,
    dedupe: false
  });
  await notifySafely("reason", () => notifyDoctorReason(updated), updated);
  return updated;
}

export type IncomingTextResult =
  | { handled: "attendance"; result: AttendanceResult }
  | { handled: "reason"; booking: Booking }
  | { handled: "stop"; client: Client }
  | { handled: "none"; client?: Client };

/** Finds the client who wrote: by phone (SMS, WhatsApp) or by Telegram chat. */
export function findClientBySender(
  data: AppData,
  sender: { phone?: string; telegramChatId?: string }
): Client | undefined {
  if (sender.telegramChatId) {
    return data.clients.find((client) => client.telegramChatId === sender.telegramChatId);
  }
  const phone = normalizePhoneNumber(sender.phone ?? "");
  return phone ? data.clients.find((client) => client.normalizedPhone === phone) : undefined;
}

/**
 * Any text a client sends (SMS reply, WhatsApp, Telegram): "1"/"2" answers
 * the waiting reminder, "STOP" unsubscribes from offers, and other text is
 * the reason for a just-cancelled visit. Everything else is "none" (the
 * caller forwards it to the doctor).
 */
export async function handleIncomingText(params: {
  channel: MessageChannel;
  text: string;
  phone?: string;
  telegramChatId?: string;
  now?: Date;
  onStop?: (client: Client) => Promise<void>;
}): Promise<IncomingTextResult> {
  const now = params.now ?? new Date();
  const data = await appRepository.getData();
  const client = findClientBySender(data, params);

  if (!client) {
    return { handled: "none" };
  }

  const kind = parseReplyText(params.text);

  if (kind === "stop" && params.onStop) {
    await params.onStop(client);
    return { handled: "stop", client };
  }

  if (kind === "yes" || kind === "no") {
    const waiting = findBookingAwaitingAnswer(data, client, now);
    if (waiting) {
      const result = await answerAttendance({
        bookingId: waiting.id,
        answer: kind,
        channel: params.channel,
        now
      });
      return { handled: "attendance", result };
    }
  }

  const reasonFor = kind ? undefined : findBookingAwaitingReason(data, client, now);
  if (reasonFor) {
    return {
      handled: "reason",
      booking: await recordDeclineReason({ booking: reasonFor, text: params.text, channel: params.channel, now })
    };
  }

  return { handled: "none", client };
}

/**
 * Morning job: reminders still without an answer when the visit day starts
 * become "no answer" (the doctor sees them in the summary). Late answers on
 * the same day are still accepted.
 */
export async function markUnansweredReminders(now: Date = new Date()): Promise<number> {
  const today = utcToClinic(now).date;
  let marked = 0;

  await appRepository.updateData((data) => ({
    ...data,
    bookings: data.bookings.map((booking) => {
      if (
        booking.status === "confirmed" &&
        booking.attendance?.status === "awaiting" &&
        booking.date <= today
      ) {
        marked += 1;
        return { ...booking, attendance: { ...booking.attendance, status: "no_response" } };
      }
      return booking;
    })
  }));

  return marked;
}
