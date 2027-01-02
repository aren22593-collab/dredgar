import { normalizeEnteredPhone, PHONE_ERROR } from "@/lib/phone/armenianPhone";
import { appRepository } from "@/lib/repositories/appRepository";
import type { Booking, Client } from "@/types/domain";

/**
 * The doctor corrects a booking's phone number (Jan 2027: a client typed hers
 * wrong on the site). The booking gets the new number; when a client card
 * already has it, the booking is linked to that card. The card the wrong
 * number had made is merged into it and removed when it holds nothing else
 * (no other booking, no procedures): its consents, language and father's name
 * move over. Without a card for the new number, the booking's own card takes
 * the number if only this booking uses it.
 */
export async function changeBookingPhone(bookingId: string, phone: string) {
  const normalizedPhone = normalizeEnteredPhone(phone);
  if (!normalizedPhone) {
    throw new Error(PHONE_ERROR);
  }

  let result!: { booking: Booking; clientId?: string; mergedClientId?: string };
  const now = new Date().toISOString();

  await appRepository.updateData((data) => {
    const booking = data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      throw new Error("Booking not found");
    }

    const previous = booking.clientId ? data.clients.find((client) => client.id === booking.clientId) : undefined;
    const target = data.clients.find((client) => client.normalizedPhone === normalizedPhone);
    const previousOnlyHere =
      previous &&
      !data.bookings.some((item) => item.id !== bookingId && item.clientId === previous.id) &&
      !(data.clientProcedureRecords ?? []).some((record) => record.clientId === previous.id);

    let clients = data.clients;
    let clientId = booking.clientId;
    let mergedClientId: string | undefined;

    if (target && previous && target.id !== previous.id) {
      clientId = target.id;
      if (previousOnlyHere) {
        mergedClientId = previous.id;
        const merged: Client = {
          ...target,
          middleName: target.middleName || previous.middleName,
          language: target.language ?? previous.language,
          consents: [...(target.consents ?? []), ...(previous.consents ?? [])],
          ...(previous.dataConsentAt && !target.dataConsentAt
            ? { dataConsentAt: previous.dataConsentAt, dataConsentVersion: previous.dataConsentVersion }
            : {}),
          ...(previous.marketingConsent !== undefined && target.marketingConsent === undefined
            ? { marketingConsent: previous.marketingConsent }
            : {}),
          updatedAt: now
        };
        clients = data.clients.filter((client) => client.id !== previous.id).map((client) => (client.id === target.id ? merged : client));
      }
    } else if (target) {
      clientId = target.id;
    } else if (previous && previousOnlyHere) {
      clients = data.clients.map((client) =>
        client.id === previous.id ? { ...client, phone: normalizedPhone, normalizedPhone, updatedAt: now } : client
      );
    }

    const updated: Booking = { ...booking, phone: normalizedPhone, ...(clientId ? { clientId } : {}), updatedAt: now };
    result = { booking: updated, clientId, mergedClientId };
    return {
      ...data,
      clients,
      bookings: data.bookings.map((item) => (item.id === bookingId ? updated : item))
    };
  });

  return result;
}
