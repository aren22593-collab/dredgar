import { z } from "zod";
import { minutesFromTime } from "@/lib/availability/time";
import { splitClientFullName } from "@/lib/clients/clientImport";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { preparationFromServiceName } from "./preparations";
import { reminderSlotKey } from "@/lib/scheduler/reminders";
import type { AppData, BlockedTime, Booking, Client, ClientNote, ClientProcedureRecord, Service } from "@/types/domain";

/**
 * One-off move from the doctor's previous booking program (Bumpix): clients,
 * past visits, upcoming visits and blocked hours. SILENT by design: it only
 * changes the data, so no SMS, Telegram or confirmation goes to anyone.
 * Every item has the old program's id, so running it again adds nothing twice.
 * What the app already has wins: only empty fields of a client are filled.
 */

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const sourceId = z.string().trim().regex(/^[A-Za-z0-9._-]{1,40}$/);
const phone = z.string().trim().min(1).max(40);

export const historyImportSchema = z.object({
  clients: z
    .array(
      z.object({
        fullName: z.string().trim().max(200),
        phone,
        comment: z.string().trim().max(2000).optional(),
        balance: z.number().finite().optional(),
        discount: z.number().min(0).max(100).optional(),
        blacklisted: z.boolean().optional()
      })
    )
    .max(5000)
    .default([]),
  visits: z
    .array(
      z.object({
        id: sourceId,
        phone,
        date,
        services: z
          .array(
            z.object({
              name: z.string().trim().min(1).max(300),
              serviceId: z.string().optional(),
              price: z.number().min(0).optional()
            })
          )
          .min(1),
        comment: z.string().trim().max(2000).optional()
      })
    )
    .max(5000)
    .default([]),
  upcoming: z
    .array(
      z
        .object({
          id: sourceId,
          phone,
          date,
          startTime: time,
          endTime: time,
          serviceIds: z.array(z.string().min(1)).min(1),
          price: z.number().int().min(0),
          comment: z.string().trim().max(2000).optional()
        })
        .refine((item) => item.startTime < item.endTime)
    )
    .max(500)
    .default([]),
  blocked: z
    .array(
      z
        .object({ id: sourceId, date, startTime: time, endTime: time, reason: z.string().trim().max(300).optional() })
        .refine((item) => item.startTime < item.endTime)
    )
    .max(500)
    .default([]),
  /** Past visits (already imported in `visits`) to show in the calendar too, as completed bookings. */
  calendar: z
    .array(
      z.object({ id: sourceId, startTime: time, endTime: time }).refine((item) => item.startTime < item.endTime)
    )
    .max(2000)
    .default([]),
  /** Birthdays for clients who have none yet. */
  birthdays: z.array(z.object({ phone, birthDate: date })).max(5000).default([]),
  /** Fill the card tabs (preparations, notes) from the imported visits. */
  fillCards: z.boolean().default(false),
  /** Whether the app itself should remind the imported upcoming visits. */
  reminders: z.boolean().default(false)
});

export type HistoryImport = z.infer<typeof historyImportSchema>;

export type HistoryImportResult = {
  clientsAdded: number;
  clientsFilled: number;
  visitsAdded: number;
  upcomingAdded: number;
  blockedAdded: number;
  calendarAdded: number;
  birthdaysAdded: number;
  preparationsFilled: number;
  notesAdded: number;
  alreadyThere: number;
  /** Source ids that could not be taken (no such client, unknown service). */
  failed: string[];
  /** Imported visits that overlap a booking already in the app. */
  overlaps: string[];
};

/** Pure: the new data and what was done. */
export function applyHistoryImport(
  data: AppData,
  input: HistoryImport,
  now: Date
): { data: AppData; result: HistoryImportResult } {
  const stamp = now.toISOString();
  const result: HistoryImportResult = {
    clientsAdded: 0,
    clientsFilled: 0,
    visitsAdded: 0,
    upcomingAdded: 0,
    blockedAdded: 0,
    calendarAdded: 0,
    birthdaysAdded: 0,
    preparationsFilled: 0,
    notesAdded: 0,
    alreadyThere: 0,
    failed: [],
    overlaps: []
  };

  const clients: Client[] = [...data.clients];
  const indexByPhone = new Map(
    clients.map((client, index) => [normalizePhoneNumber(client.normalizedPhone || client.phone) ?? client.phone, index])
  );

  for (const item of input.clients) {
    const normalizedPhone = normalizePhoneNumber(item.phone);
    if (!normalizedPhone) {
      result.failed.push(item.phone);
      continue;
    }
    const index = indexByPhone.get(normalizedPhone);
    if (index === undefined) {
      const fullName = item.fullName || normalizedPhone;
      clients.push({
        id: `client_bumpix_${normalizedPhone.slice(1)}`,
        fullName,
        ...splitClientFullName(fullName),
        phone: normalizedPhone,
        normalizedPhone,
        comment: item.comment || undefined,
        balance: item.balance,
        discount: item.discount,
        status: "active",
        isVip: false,
        isBlacklisted: Boolean(item.blacklisted),
        ...(item.blacklisted ? { blacklistMode: "on" as const } : {}),
        source: "bumpix",
        preferredChannel: "sms",
        createdAt: stamp,
        updatedAt: stamp
      });
      indexByPhone.set(normalizedPhone, clients.length - 1);
      result.clientsAdded += 1;
      continue;
    }

    const existing = clients[index];
    const patch: Partial<Client> = {};
    if (!existing.comment && !existing.notes && item.comment) patch.comment = item.comment;
    if (!existing.balance && item.balance) patch.balance = item.balance;
    if (!existing.discount && item.discount) patch.discount = item.discount;
    if (item.blacklisted && existing.blacklistMode === undefined && !existing.isBlacklisted) {
      patch.blacklistMode = "on";
      patch.isBlacklisted = true;
    }
    if (Object.keys(patch).length) {
      clients[index] = { ...existing, ...patch, updatedAt: stamp };
      result.clientsFilled += 1;
    }
  }

  const clientIndex = (value: string) => indexByPhone.get(normalizePhoneNumber(value) ?? "");

  // Past visits: lines in the client's treatment history, and the visit counter.
  const recordIds = new Set(data.clientProcedureRecords.map((record) => record.id));
  const records: ClientProcedureRecord[] = [];
  for (const visit of input.visits) {
    const index = clientIndex(visit.phone);
    if (index === undefined) {
      result.failed.push(visit.id);
      continue;
    }
    const recordId = (position: number) => `bumpix_${visit.id}_${position}`;
    if (recordIds.has(recordId(0))) {
      result.alreadyThere += 1;
      continue;
    }
    const client = clients[index];
    visit.services.forEach((service, position) => {
      recordIds.add(recordId(position));
      records.push({
        id: recordId(position),
        clientId: client.id,
        date: visit.date,
        serviceName: service.name,
        serviceId: service.serviceId,
        price: service.price,
        currency: "AMD",
        comment: position === 0 ? visit.comment || undefined : undefined,
        createdAt: stamp,
        updatedAt: stamp
      });
    });
    clients[index] = {
      ...client,
      visitsCount: (client.visitsCount ?? 0) + 1,
      lastVisitDate: client.lastVisitDate && client.lastVisitDate > visit.date ? client.lastVisitDate : visit.date
    };
    result.visitsAdded += 1;
  }

  // Upcoming visits: already agreed with the client, so confirmed from the start.
  const servicesById = new Map(data.services.map((service) => [service.id, service]));
  const bookingIds = new Set(data.bookings.map((booking) => booking.id));
  const added: Booking[] = [];
  for (const item of input.upcoming) {
    const id = `booking_bumpix_${item.id}`;
    if (bookingIds.has(id)) {
      result.alreadyThere += 1;
      continue;
    }
    const index = clientIndex(item.phone);
    const services = item.serviceIds.flatMap((serviceId) => servicesById.get(serviceId) ?? []);
    if (index === undefined || services.length !== item.serviceIds.length) {
      result.failed.push(item.id);
      continue;
    }
    const overlaps = data.bookings.some(
      (booking) =>
        booking.date === item.date &&
        (booking.status === "pending" || booking.status === "confirmed" || booking.status === "reschedule_requested") &&
        booking.startTime < item.endTime &&
        item.startTime < booking.endTime
    );
    if (overlaps) result.overlaps.push(item.id);
    const client = clients[index];
    const booking: Booking = {
      id,
      clientId: client.id,
      firstName: client.firstName ?? client.fullName,
      lastName: client.lastName ?? "",
      phone: client.normalizedPhone,
      selectedServiceIds: item.serviceIds,
      servicesSnapshot: services,
      totalDurationMinutes: minutesFromTime(item.endTime) - minutesFromTime(item.startTime),
      totalPrice: item.price,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      comment: item.comment || undefined,
      preferredChannel: client.preferredChannel ?? "sms",
      status: "confirmed",
      confirmedAt: stamp,
      createdAt: stamp,
      updatedAt: stamp
    };
    if (!input.reminders) {
      // Marked as already reminded for this time: the old program reminds them.
      booking.reminder = { slot: reminderSlotKey(booking), createdAt: stamp };
    }
    bookingIds.add(id);
    added.push(booking);
    if (!client.nextBookingDate || client.nextBookingDate < stamp.slice(0, 10) || client.nextBookingDate > item.date) {
      clients[index] = { ...client, nextBookingDate: item.date };
    }
    result.upcomingAdded += 1;
  }

  // Past visits in the calendar. The visit counter already has them, so it is not touched.
  let allRecords = [...records, ...data.clientProcedureRecords];
  if (input.calendar.length) {
    const byVisit = new Map<string, ClientProcedureRecord[]>();
    for (const record of allRecords) {
      const visitId = /^bumpix_(.+)_\d+$/.exec(record.id)?.[1];
      if (visitId) byVisit.set(visitId, [...(byVisit.get(visitId) ?? []), record]);
    }
    const clientsById = new Map(clients.map((client) => [client.id, client]));
    const linked = new Map<string, string>();
    for (const item of input.calendar) {
      const id = `booking_bumpix_${item.id}`;
      if (bookingIds.has(id)) {
        result.alreadyThere += 1;
        continue;
      }
      const lines = byVisit.get(item.id);
      const client = lines && clientsById.get(lines[0].clientId);
      if (!lines || !client || lines[0].date > stamp.slice(0, 10)) {
        result.failed.push(item.id);
        continue;
      }
      const duration = minutesFromTime(item.endTime) - minutesFromTime(item.startTime);
      const services: Service[] = lines.map((line) => ({
        id: line.serviceId ?? line.id,
        category: servicesById.get(line.serviceId ?? "")?.category ?? "",
        name: { hy: line.serviceName, ru: line.serviceName, en: line.serviceName },
        description: { hy: "", ru: "", en: "" },
        durationMinutes: duration,
        price: line.price ?? 0,
        active: false
      }));
      added.push({
        id,
        clientId: client.id,
        firstName: client.firstName ?? client.fullName,
        lastName: client.lastName ?? "",
        phone: client.normalizedPhone,
        selectedServiceIds: services.map((service) => service.id),
        servicesSnapshot: services,
        totalDurationMinutes: duration,
        totalPrice: services.reduce((sum, service) => sum + service.price, 0),
        date: lines[0].date,
        startTime: item.startTime,
        endTime: item.endTime,
        comment: lines[0].comment,
        preferredChannel: client.preferredChannel ?? "sms",
        status: "completed",
        confirmedAt: stamp,
        completedAt: stamp,
        createdAt: stamp,
        updatedAt: stamp
      });
      bookingIds.add(id);
      lines.forEach((line) => linked.set(line.id, id));
      result.calendarAdded += 1;
    }
    allRecords = allRecords.map((record) =>
      linked.has(record.id) ? { ...record, bookingId: linked.get(record.id) } : record
    );
  }

  for (const item of input.birthdays) {
    const index = clientIndex(item.phone);
    if (index === undefined) {
      result.failed.push(item.phone);
    } else if (!clients[index].birthDate) {
      clients[index] = { ...clients[index], birthDate: item.birthDate };
      result.birthdaysAdded += 1;
    }
  }

  const notes: ClientNote[] = [];
  if (input.fillCards) {
    const noteIds = new Set(data.clientNotes.map((note) => note.id));
    const addNote = (id: string, clientId: string, text: string, day: string) => {
      if (!text.trim() || noteIds.has(id)) return;
      noteIds.add(id);
      notes.push({ id, clientId, text: text.trim(), author: "Bumpix", pinned: false, date: day, createdAt: stamp, updatedAt: stamp });
      result.notesAdded += 1;
    };
    allRecords = allRecords.map((record) => {
      if (!record.id.startsWith("bumpix_")) return record;
      if (record.comment) addNote(`note_${record.id}`, record.clientId, record.comment, record.date);
      const preparation = record.preparationName ? null : preparationFromServiceName(record.serviceName);
      if (!preparation) return record;
      result.preparationsFilled += 1;
      return { ...record, ...preparation };
    });
  }

  const blockedIds = new Set(data.blockedTimes.map((item) => item.id));
  const blocked: BlockedTime[] = [];
  for (const item of input.blocked) {
    const id = `blocked_bumpix_${item.id}`;
    if (blockedIds.has(id)) {
      result.alreadyThere += 1;
      continue;
    }
    blockedIds.add(id);
    blocked.push({ id, date: item.date, startTime: item.startTime, endTime: item.endTime, reason: item.reason || undefined });
    result.blockedAdded += 1;
  }

  return {
    data: {
      ...data,
      clients,
      clientProcedureRecords: allRecords,
      bookings: [...added, ...data.bookings],
      clientNotes: [...notes, ...data.clientNotes],
      blockedTimes: [...data.blockedTimes, ...blocked]
    },
    result
  };
}
