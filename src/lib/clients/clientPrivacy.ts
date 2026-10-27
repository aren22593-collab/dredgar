import { createRequire } from "node:module";
import type { ArchiverOptions, ZipArchive as ZipArchiveInstance } from "archiver";
import { readAudit } from "@/lib/audit/auditLog";
import { deleteClientPhotoFile, readClientPhotoFile } from "@/lib/clients/clientPhotoStorage";
import { deletePortfolioImageByUrl } from "@/lib/portfolio/portfolioImageStorage";
import { appRepository } from "@/lib/repositories/appRepository";
import type { AppData, Booking, Client } from "@/types/domain";

/**
 * The client's rights in the admin: get a copy of everything stored about
 * them, and be erased. Erasing removes the card, photos, notes, procedure
 * history and consents; bookings stay for the clinic's statistics without
 * anything that identifies the person, and messages keep only that they
 * were sent.
 */

const require = createRequire(import.meta.url);
const { ZipArchive } = require("archiver") as {
  ZipArchive: new (options?: ArchiverOptions) => ZipArchiveInstance;
};

export const ANONYMIZED_NAME = "—";
export const ANONYMIZED_MESSAGE = "[deleted at the client's request]";

const belongsTo = (client: Client) => (booking: Booking) =>
  booking.clientId === client.id || (!booking.clientId && booking.phone === client.normalizedPhone);

/** Everything about one client, as plain data (no photo files). */
export function collectClientData(data: AppData, clientId: string) {
  const client = data.clients.find((item) => item.id === clientId);
  if (!client) {
    return null;
  }
  const bookings = data.bookings.filter(belongsTo(client));
  const bookingIds = new Set(bookings.map((booking) => booking.id));
  const mine = (item: { clientId?: string; bookingId?: string }) =>
    item.clientId === client.id || (item.bookingId !== undefined && bookingIds.has(item.bookingId));

  return {
    client,
    bookings,
    procedures: data.clientProcedureRecords.filter((item) => item.clientId === client.id),
    notes: data.clientNotes.filter((item) => item.clientId === client.id),
    photos: data.clientPhotos.filter((item) => item.clientId === client.id),
    messages: data.smsQueue.filter(mine),
    messageLog: data.smsLogs.filter(mine),
    portfolio: data.portfolio.filter((item) => item.clientId === client.id)
  };
}

const readme = [
  "Հաճախորդի բոլոր տվյալները / Все данные клиента / All client data",
  "",
  "client-data.json — քարտը, համաձայնությունները, գրանցումները, պրոցեդուրաները, նշումները, հաղորդագրությունները, գործողությունների մատյանը։",
  "client-data.json — карточка, согласия, записи, процедуры, заметки, сообщения, журнал действий.",
  "client-data.json — the card, consents, bookings, procedures, notes, messages, activity log.",
  "photos/ — նկարներ / фотографии / photos."
].join("\r\n");

/** ZIP with client-data.json, the photos and a short README. */
export async function buildClientDataArchive(clientId: string) {
  const data = await appRepository.getData();
  const collected = collectClientData(data, clientId);
  if (!collected) {
    return null;
  }
  const activityLog = await readAudit({ clientId, limit: 10_000 });
  const json = JSON.stringify(
    { exportedAt: new Date().toISOString(), ...collected, activityLog },
    null,
    2
  );

  const photoFiles: Array<{ name: string; content: Buffer }> = [];
  for (const photo of collected.photos) {
    try {
      photoFiles.push({
        name: `photos/${photo.date}_${photo.fileName}`,
        content: await readClientPhotoFile(photo.fileName)
      });
    } catch {
      // A missing file is still listed in client-data.json.
    }
  }

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const chunks: Buffer[] = [];
    archive.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    archive.on("warning", reject);
    archive.on("error", reject);
    archive.on("end", () => resolve(Buffer.concat(chunks)));
    archive.append(Buffer.from(json, "utf-8"), { name: "client-data.json" });
    archive.append(Buffer.from(readme, "utf-8"), { name: "README.txt" });
    for (const file of photoFiles) {
      archive.append(file.content, { name: file.name });
    }
    void archive.finalize();
  });

  return { buffer, client: collected.client };
}

export type AnonymizeSummary = {
  bookings: number;
  photos: number;
  notes: number;
  procedures: number;
  messages: number;
  portfolio: number;
};

/**
 * The data without the client (pure). Also returns the files to delete
 * afterwards: the client's photos and their portfolio images.
 */
export function anonymizeClientData(data: AppData, clientId: string) {
  const collected = collectClientData(data, clientId);
  if (!collected) {
    return null;
  }
  const { client } = collected;
  const bookingIds = new Set(collected.bookings.map((booking) => booking.id));
  const isMine = (item: { clientId?: string; bookingId?: string }) =>
    item.clientId === client.id || (item.bookingId !== undefined && bookingIds.has(item.bookingId));
  const now = new Date().toISOString();

  const bookings = data.bookings.map((booking): Booking => {
    if (!bookingIds.has(booking.id)) {
      return booking;
    }
    // Services, date, price and status stay for the statistics.
    return {
      ...booking,
      clientId: undefined,
      firstName: ANONYMIZED_NAME,
      lastName: "",
      phone: "",
      comment: undefined,
      cancellationReason: booking.cancellationReason ? ANONYMIZED_MESSAGE : undefined,
      telegramChatId: undefined,
      clientFlags: undefined,
      attendance: booking.attendance ? { ...booking.attendance, reason: undefined } : undefined,
      updatedAt: now
    };
  });

  const scrub = <T extends { clientId?: string; phone: string; message: string }>(item: T): T => ({
    ...item,
    clientId: undefined,
    phone: "",
    message: ANONYMIZED_MESSAGE
  });

  const next: AppData = {
    ...data,
    clients: data.clients.filter((item) => item.id !== client.id),
    bookings,
    clientProcedureRecords: data.clientProcedureRecords.filter((item) => item.clientId !== client.id),
    clientNotes: data.clientNotes.filter((item) => item.clientId !== client.id),
    clientPhotos: data.clientPhotos.filter((item) => item.clientId !== client.id),
    // Messages not sent yet are dropped; sent ones keep only type, date and status.
    smsQueue: data.smsQueue
      .filter((item) => !(isMine(item) && item.status === "scheduled"))
      .map((item) => (isMine(item) ? { ...scrub(item), variables: undefined } : item)),
    smsLogs: data.smsLogs.map((item) => (isMine(item) ? scrub(item) : item)),
    portfolio: data.portfolio.filter((item) => item.clientId !== client.id)
  };

  const summary: AnonymizeSummary = {
    bookings: collected.bookings.length,
    photos: collected.photos.length,
    notes: collected.notes.length,
    procedures: collected.procedures.length,
    messages: collected.messages.length + collected.messageLog.length,
    portfolio: collected.portfolio.length
  };

  return {
    data: next,
    photoFiles: collected.photos.map((photo) => photo.fileName),
    portfolioImages: collected.portfolio.map((item) => item.imageUrl),
    summary
  };
}

/** Erases the client (see anonymizeClientData) and deletes their files. */
export async function anonymizeClient(clientId: string): Promise<AnonymizeSummary | null> {
  let result: ReturnType<typeof anonymizeClientData> = null;
  await appRepository.updateData((data) => {
    result = anonymizeClientData(data, clientId);
    return result ? result.data : data;
  });
  const done = result as ReturnType<typeof anonymizeClientData>;
  if (!done) {
    return null;
  }
  for (const fileName of done.photoFiles) {
    await deleteClientPhotoFile(fileName);
  }
  for (const url of done.portfolioImages) {
    await deletePortfolioImageByUrl(url);
  }
  return done.summary;
}
