import { appRepository } from "@/lib/repositories/appRepository";
import type { Booking } from "@/types/domain";

/**
 * The doctor's answer to "this phone's card has another name": the same
 * person (a missing father's name then goes to the card) or another person
 * (the booking keeps the name typed on the site). Either way the warning goes.
 */
export async function resolveNameCheck(bookingId: string, answer: "same" | "other"): Promise<Booking> {
  let updated: Booking | undefined;
  await appRepository.updateData((data) => {
    const booking = data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      throw new Error("Booking not found");
    }
    updated = {
      ...booking,
      nameCheck: { cardName: booking.nameCheck?.cardName ?? "", status: answer },
      updatedAt: new Date().toISOString()
    };
    const middleName = booking.middleName?.trim();
    return {
      ...data,
      bookings: data.bookings.map((item) => (item.id === bookingId ? updated! : item)),
      clients:
        answer === "same" && middleName && booking.clientId
          ? data.clients.map((client) =>
              client.id === booking.clientId && !client.middleName ? { ...client, middleName } : client
            )
          : data.clients
    };
  });
  return updated!;
}
