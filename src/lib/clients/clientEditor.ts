import { normalizeEnteredPhone, normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { setClientChannel } from "@/lib/messaging/setClientChannel";
import { appRepository } from "@/lib/repositories/appRepository";
import { clientsRepository } from "@/lib/repositories/clientsRepository";
import { splitClientFullName } from "./clientImport";
import { clientEditorSchema, clientPatchSchema } from "./clientSchemas";
import type { ConsentChange } from "./consents";

type ConsentFields = { marketingConsent?: boolean; photosConsent?: boolean; portfolioConsent?: boolean };

/** Consents ticked by the doctor go to the journal (channel "clinic"), not straight onto the card. */
function splitConsents<T extends ConsentFields>(values: T) {
  const { marketingConsent, photosConsent, portfolioConsent, ...rest } = values;
  const changes: ConsentChange[] = [];
  if (marketingConsent !== undefined) changes.push({ kind: "marketing", granted: marketingConsent });
  if (photosConsent !== undefined) changes.push({ kind: "photos", granted: photosConsent });
  if (portfolioConsent !== undefined) changes.push({ kind: "portfolio", granted: portfolioConsent });
  return { rest, changes };
}

/** First and last name as typed in the card's own fields, else split from the full name. */
function namesOf(values: { firstName?: string; lastName?: string }, fullName: string) {
  if (values.firstName !== undefined || values.lastName !== undefined) {
    return { firstName: values.firstName?.trim() || undefined, lastName: values.lastName?.trim() || undefined };
  }
  return splitClientFullName(fullName);
}

/** isVip / isBlacklisted (kept for older code and exports) follow the chosen mode. */
const withFlags = <T extends { vipMode?: string; blacklistMode?: string; isVip?: boolean; isBlacklisted?: boolean }>(
  values: T
): T => ({
  ...values,
  ...(values.vipMode ? { isVip: values.vipMode === "on" } : {}),
  ...(values.blacklistMode ? { isBlacklisted: values.blacklistMode === "on" } : {})
});

export async function createManualClient(input: unknown) {
  const { rest: values, changes } = splitConsents(withFlags(clientEditorSchema.parse(input)));
  const normalizedPhone = normalizeEnteredPhone(values.phone);

  if (!normalizedPhone) {
    throw new Error("Invalid phone");
  }

  const splitName = namesOf(values, values.fullName);
  const result = await clientsRepository.upsertClientByPhone({
    ...values,
    ...splitName,
    normalizedPhone,
    source: "manual"
  });
  if (changes.length) {
    result.client = (await clientsRepository.addConsents(result.client.id, changes, "clinic")) ?? result.client;
  }
  return result;
}

export async function updateManualClient(clientId: string, input: unknown) {
  const { rest: values, changes } = splitConsents(withFlags(clientPatchSchema.parse(input)));
  const existingClient = await clientsRepository.getClientById(clientId);

  if (!existingClient) {
    return null;
  }

  const phone = values.phone ?? existingClient.phone;
  // A newly typed number is checked strictly; the stored one is kept as it is.
  const normalizedPhone = values.phone ? normalizeEnteredPhone(values.phone) : normalizePhoneNumber(phone);

  if (!normalizedPhone) {
    throw new Error("Invalid phone");
  }

  const fullName = values.fullName ?? existingClient.fullName;
  const splitName = namesOf(values, fullName);
  const updated = await clientsRepository.updateClient(clientId, {
    ...values,
    ...splitName,
    fullName,
    phone,
    normalizedPhone
  });
  // A corrected name shows on the client's bookings (and so in the calendar) too.
  if (fullName !== existingClient.fullName) {
    await appRepository.updateData((data) => ({
      ...data,
      bookings: data.bookings.map((booking) =>
        booking.clientId === clientId
          ? { ...booking, firstName: splitName.firstName ?? fullName, lastName: splitName.lastName ?? "" }
          : booking
      )
    }));
  }
  // Only real changes are journaled (applyConsents skips an unchanged answer).
  const withConsents = changes.length
    ? await clientsRepository.addConsents(clientId, changes, "clinic")
    : updated;

  // Open bookings and queued messages follow the new channel.
  if (values.preferredChannel && values.preferredChannel !== existingClient.preferredChannel) {
    await setClientChannel(clientId, values.preferredChannel);
    return clientsRepository.getClientById(clientId);
  }

  return withConsents ?? updated;
}
