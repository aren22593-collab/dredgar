import { appRepository } from "@/lib/repositories/appRepository";
import { clinicToday } from "@/lib/time/clinicTime";
import { resolveClientRules, statsForClients, type ClientStats } from "./clientSegments";
import type { ClientRules } from "@/types/domain";

/**
 * Segments, VIP / blacklist and discounts of every client, computed on the
 * server with the rules from the settings (the admin pages show these).
 */
export async function loadClientInsights(): Promise<{
  clientRules: ClientRules;
  stats: Record<string, ClientStats>;
}> {
  const data = await appRepository.getData();
  const clientRules = resolveClientRules(data.settings);
  return {
    clientRules,
    stats: statsForClients(data.clients, data.bookings, clinicToday(), clientRules)
  };
}
