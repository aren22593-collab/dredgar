import { CHANNEL_LABELS } from "@/lib/messaging/channels";
import { appRepository } from "@/lib/repositories/appRepository";
import { formatMessageDate } from "@/lib/sms/templates";
import { sendDoctorMessage } from "@/lib/telegram/doctorBot";
import { utcToClinic } from "@/lib/time/clinicTime";
import type { AppData, Booking, Client, MessageChannel } from "@/types/domain";

/**
 * What the doctor's Telegram bot tells the doctor about clients' answers:
 * a morning summary for the day (confirmed / cancelled and why / no answer),
 * a message right away when a client cancels, the reason when it comes, and
 * any client message the app could not handle by itself.
 * Texts are in Russian with an Armenian title, like the other doctor messages.
 */

const nameOf = (booking: Booking, client?: Client) =>
  client?.fullName || `${booking.firstName} ${booking.lastName}`.trim() || booking.phone;

const servicesOf = (booking: Booking) =>
  booking.servicesSnapshot.map((service) => service.name.ru || service.name.hy).join(", ");

const line = (booking: Booking, client?: Client) => {
  const services = servicesOf(booking);
  return `• ${booking.startTime} ${nameOf(booking, client)}${services ? ` — ${services}` : ""} (${booking.phone})`;
};

/**
 * The morning summary for `date` (clinic day), or null when there is nothing
 * to report. Pure: the caller passes the data.
 */
export function buildMorningSummary(data: AppData, date: string): string | null {
  const clientById = new Map(data.clients.map((client) => [client.id, client]));
  const ofDay = data.bookings
    .filter((booking) => booking.date === date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const client = (booking: Booking) => (booking.clientId ? clientById.get(booking.clientId) : undefined);

  const active = ofDay.filter((booking) => booking.status === "confirmed");
  const confirmed = active.filter((booking) => booking.attendance?.status === "confirmed");
  const noAnswer = active.filter(
    (booking) => booking.attendance?.status === "no_response" || booking.attendance?.status === "awaiting"
  );
  const notAsked = active.filter((booking) => !booking.attendance);
  const declined = ofDay.filter(
    (booking) => booking.status === "cancelled" && booking.cancelledBy === "client"
  );
  const pending = ofDay.filter(
    (booking) => booking.status === "pending" || booking.status === "reschedule_requested"
  );

  if (!active.length && !declined.length && !pending.length) {
    return null;
  }

  const section = (title: string, items: Booking[], extra?: (booking: Booking) => string) =>
    items.length
      ? [`${title} (${items.length}):`, ...items.map((booking) => `${line(booking, client(booking))}${extra ? extra(booking) : ""}`), ""]
      : [];

  return [
    `☀️ Այսօրվա գրանցումները / Записи на сегодня, ${formatMessageDate(date)}`,
    "",
    ...section("✅ Подтвердили, что придут", confirmed),
    ...section("❌ Отказались", declined, (booking) =>
      booking.cancellationReason ? `\n   причина: «${booking.cancellationReason}»` : "\n   причину не написали"
    ),
    ...section("❓ Не ответили на напоминание", noAnswer),
    ...section("📌 Без напоминания (записаны поздно)", notAsked),
    ...section("⏳ Ждут вашего подтверждения", pending),
    `Всего придут или могут прийти: ${active.length}`
  ]
    .join("\n")
    .trim();
}

/** Morning job: the summary for today goes to the doctor's bot. */
export async function sendMorningSummary(now: Date = new Date()): Promise<boolean> {
  const data = await appRepository.getData();
  const text = buildMorningSummary(data, utcToClinic(now).date);
  return text ? sendDoctorMessage(text) : false;
}

const clientOf = async (booking: Booking) => {
  const data = await appRepository.getData();
  return booking.clientId ? data.clients.find((item) => item.id === booking.clientId) : undefined;
};

/** Right away when a client answers "I can't come". */
export async function notifyDoctorDeclined(booking: Booking) {
  const client = await clientOf(booking);
  await sendDoctorMessage(
    [
      "❌ Հաճախորդը չի գա / Клиент отказался от визита",
      "",
      `👤 ${nameOf(booking, client)}, ${booking.phone}`,
      `📅 ${formatMessageDate(booking.date)} ${booking.startTime}–${booking.endTime}`,
      servicesOf(booking) ? `💉 ${servicesOf(booking)}` : "",
      booking.attendance?.channel ? `📨 Ответ пришёл через ${CHANNEL_LABELS[booking.attendance.channel]}` : "",
      "",
      "Запись отменена, время свободно. Причину пришлю, когда клиент ответит."
    ]
      .filter((part, index, all) => part !== "" || all[index - 1] !== "")
      .join("\n")
  );
}

/** When the client writes why they cannot come. */
export async function notifyDoctorReason(booking: Booking) {
  const client = await clientOf(booking);
  await sendDoctorMessage(
    [
      "💬 Չեղարկման պատճառը / Причина отказа",
      "",
      `👤 ${nameOf(booking, client)}, ${booking.phone}`,
      `📅 ${formatMessageDate(booking.date)} ${booking.startTime}`,
      `«${booking.cancellationReason ?? ""}»`
    ].join("\n")
  );
}

/** A client's message the app could not match to a reminder or a reason. */
export async function notifyDoctorClientMessage(params: {
  channel: MessageChannel;
  text: string;
  client?: Client;
  sender: string;
}) {
  const who = params.client
    ? `${params.client.fullName}, ${params.client.normalizedPhone}`
    : params.channel === "telegram"
      ? "неизвестный пользователь Telegram"
      : params.sender;
  await sendDoctorMessage(
    [
      "✉️ Հաղորդագրություն հաճախորդից / Сообщение от клиента",
      "",
      `👤 ${who} (${CHANNEL_LABELS[params.channel]})`,
      `«${params.text.trim().slice(0, 1000)}»`
    ].join("\n")
  );
}
