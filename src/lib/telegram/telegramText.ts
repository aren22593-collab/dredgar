import type { Booking, BookingStatus, TimeSlot } from "@/types/domain";
import { bookingFullName } from "@/lib/bookings/bookingName";

// The doctor's chat is bilingual (hy / ru), like the header line below.
const statusLabels: Record<BookingStatus, string> = {
  pending: "Սպասում է / Ожидает",
  confirmed: "Հաստատված / Подтверждена",
  cancelled: "Չեղարկված / Отменена",
  reschedule_requested: "Այլ ժամ / Перенос",
  completed: "Ավարտված / Завершена",
  no_show: "Չներկայացավ / Не пришёл"
};

export const telegramStatusLabel = (status: BookingStatus) =>
  statusLabels[status] ?? status;

const formatPrice = (value: number) => new Intl.NumberFormat("hy-AM").format(value);

const discountSources = { manual: "из карточки", vip: "VIP", birthday: "день рождения" } as const;

/** VIP, blacklist and the discount, so the doctor sees them before confirming. */
const clientFlagLines = (booking: Booking) => {
  const flags = booking.clientFlags;
  if (!flags) {
    return [];
  }
  return [
    flags.isVip ? "⭐ VIP-клиент" : "",
    flags.isBlacklisted ? "⚠️ Клиент в чёрном списке" : "",
    flags.discountPercent
      ? `🏷 Скидка ${flags.discountPercent}% (${discountSources[flags.discountSource ?? "manual"]}) — со скидкой ${formatPrice(
          Math.round(booking.totalPrice * (1 - flags.discountPercent / 100))
        )} AMD`
      : ""
  ].filter(Boolean);
};

export const bookingRequestTelegramText = (booking: Booking) =>
  [
    "🆕 Նոր գրանցման հայտ / Новая заявка",
    "",
    `👤 Клиент: ${bookingFullName(booking)}`,
    `📞 Телефон: ${booking.phone}`,
    ...(booking.nameCheck?.status === "pending"
      ? [`⚠️ На этот номер уже есть карточка: ${booking.nameCheck.cardName}. Проверьте в админке, тот же ли это человек.`]
      : []),
    ...clientFlagLines(booking),
    "",
    "💉 Процедуры:",
    ...booking.servicesSnapshot.map(
      (service) =>
        `- ${service.name.hy} / ${service.name.ru} - ${service.durationMinutes} мин - ${formatPrice(service.price)} AMD`
    ),
    "",
    `⏱ Общая длительность: ${booking.totalDurationMinutes} мин`,
    `💰 Общая стоимость: ${formatPrice(booking.totalPrice)} AMD`,
    "",
    `📅 Дата: ${booking.date}`,
    `⏰ Время: ${booking.startTime} - ${booking.endTime}`,
    "",
    "📍 Адрес: Երևան, Սայաթ-Նովա 33",
    "",
    `💬 Комментарий: ${booking.comment || "Нет"}`,
    "",
    `📌 Статус: ${telegramStatusLabel(booking.status)}`
  ].join("\n");

export const confirmedTelegramText = (booking: Booking) =>
  `${bookingRequestTelegramText(booking)}\n\n✅ Запись подтверждена`;

export const cancelledTelegramText = (booking: Booking) =>
  booking.cancelledBy === "client"
    ? `${bookingRequestTelegramText(booking)}\n\n❌ Клиент отказался в ответ на напоминание — запись отменена`
    : `${bookingRequestTelegramText(booking)}\n\n❌ Запись отменена`;

export const rescheduleTelegramText = (booking: Booking, slots: TimeSlot[]) =>
  [
    bookingRequestTelegramText(booking),
    "",
    "🔁 Выберите варианты другого времени для клиента:",
    ...slots.map(
      (slot, index) =>
        `${index + 1}. ${slot.date} ${slot.startTime}-${slot.endTime}`
    )
  ].join("\n");

export const rescheduleSentTelegramText = (booking: Booking) =>
  `${bookingRequestTelegramText(booking)}\n\n🔁 Клиенту отправлены варианты другого времени`;

export const completedTelegramText = (booking: Booking) =>
  `${bookingRequestTelegramText(booking)}

✔️ Визит завершён`;

export const noShowTelegramText = (booking: Booking) =>
  `${bookingRequestTelegramText(booking)}

🚫 Клиент не пришёл`;
