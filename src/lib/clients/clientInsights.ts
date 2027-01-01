import { appRepository } from "@/lib/repositories/appRepository";
import { clinicToday } from "@/lib/time/clinicTime";
import { debtsByClient } from "./clientDebts";
import { resolveClientRules, statsForClients, type ClientStats } from "./clientSegments";
import type { ClientRules } from "@/types/domain";

/**
 * Segments, VIP / blacklist and discounts of every client, computed on the
 * server with the rules from the settings (the admin pages show these).
 */
export async function loadClientInsights(): Promise<{
  clientRules: ClientRules;
  stats: Record<string, ClientStats>;
  /** What each client still owes, summed over the visits (only those who owe). */
  debts: Record<string, number>;
}> {
  const data = await appRepository.getData();
  const clientRules = resolveClientRules(data.settings);
  return {
    clientRules,
    stats: statsForClients(data.clients, data.bookings, clinicToday(), clientRules),
    debts: debtsByClient(data.clientProcedureRecords)
  };
}
