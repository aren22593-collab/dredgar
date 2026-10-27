import { appRepository } from "@/lib/repositories/appRepository";
import {
  daysBetweenDates,
  getClientStats,
  groupBookingsByClient,
  resolveClientRules
} from "@/lib/clients/clientSegments";
import { clinicToday } from "@/lib/time/clinicTime";
import type { AppData, Client, ClientRules } from "@/types/domain";

/**
 * Bulk actions of the Clients page. "Remove" is a soft delete: the client is
 * archived (hidden from the lists, gets no offers or group messages) and can
 * be restored from the "Archive" tab; nothing is erased. Erasing for good is
 * the separate privacy action in the client card.
 */

export type ClientBulkAction = "archive" | "restore" | "blacklist" | "unblacklist";

/**
 * "Inactive": no visit for longer than the "lost" threshold in Settings
 * (default 180 days), or never visited and added longer ago than that, and
 * no upcoming booking.
 */
export function inactiveClientIds(data: Pick<AppData, "clients" | "bookings" | "settings">, today = clinicToday()) {
  const rules: ClientRules = resolveClientRules(data.settings);
  const grouped = groupBookingsByClient(data.clients, data.bookings);
  return data.clients
    .filter((client) => !client.archivedAt)
    .filter((client) => {
      const stats = getClientStats(client, grouped.get(client.id) ?? [], today, rules);
      if (stats.hasUpcoming) {
        return false;
      }
      // By the dates only: a status the doctor set by hand ("lost") does not
      // archive a client who came last week.
      if (stats.lastVisitDate) {
        return daysBetweenDates(stats.lastVisitDate, today) > rules.lostDays;
      }
      // Never came: inactive once the card is older than the "lost" threshold.
      return daysBetweenDates(client.createdAt.slice(0, 10), today) > rules.lostDays;
    })
    .map((client) => client.id);
}

const patchFor = (action: ClientBulkAction, client: Client, now: string): Partial<Client> | null => {
  switch (action) {
    case "archive":
      return client.archivedAt ? null : { archivedAt: now };
    case "restore":
      return client.archivedAt ? { archivedAt: undefined } : null;
    case "blacklist":
      return client.blacklistMode === "on" ? null : { blacklistMode: "on", isBlacklisted: true };
    case "unblacklist":
      return client.blacklistMode === "off" && !client.isBlacklisted
        ? null
        : {
            blacklistMode: "off",
            isBlacklisted: false,
            status: client.status === "blacklist" ? "active" : client.status
          };
  }
};

/** Applies the action to the given clients; returns how many actually changed. */
export async function applyClientBulkAction(action: ClientBulkAction, clientIds: string[]) {
  const ids = new Set(clientIds);
  const now = new Date().toISOString();
  let changed = 0;

  await appRepository.updateData((data) => ({
    ...data,
    clients: data.clients.map((client) => {
      if (!ids.has(client.id)) {
        return client;
      }
      const patch = patchFor(action, client, now);
      if (!patch) {
        return client;
      }
      changed += 1;
      return { ...client, ...patch, updatedAt: now };
    })
  }));

  return changed;
}

/** "Remove all inactive": archives every inactive client, computed on fresh data. */
export async function archiveInactiveClients() {
  const now = new Date().toISOString();
  let archived: string[] = [];

  await appRepository.updateData((data) => {
    archived = inactiveClientIds(data);
    const ids = new Set(archived);
    return {
      ...data,
      clients: data.clients.map((client) =>
        ids.has(client.id) ? { ...client, archivedAt: now, updatedAt: now } : client
      )
    };
  });

  return archived;
}
