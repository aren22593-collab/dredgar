import type { Client, PortfolioItem } from "@/types/domain";

/**
 * A client's photo may be in the public portfolio only with the client's
 * separate portfolio consent. New or changed items must say who is in the
 * picture; items saved before this rule stay as they are until edited.
 */

const changed = (item: PortfolioItem, stored: PortfolioItem | undefined) =>
  !stored ||
  stored.imageUrl !== item.imageUrl ||
  stored.subject !== item.subject ||
  stored.clientId !== item.clientId;

/** Throws the error the API turns into portfolio_subject_required / portfolio_consent_required. */
export function assertPortfolioConsent(items: PortfolioItem[], stored: PortfolioItem[], clients: Client[]) {
  const storedById = new Map(stored.map((item) => [item.id, item]));
  for (const item of items) {
    if (!changed(item, storedById.get(item.id))) {
      continue;
    }
    if (item.subject === "no_client") {
      continue;
    }
    if (item.subject !== "client" || !item.clientId) {
      throw new Error("Portfolio photo subject required");
    }
    const client = clients.find((entry) => entry.id === item.clientId);
    if (client?.portfolioConsent !== true) {
      throw new Error("Portfolio consent required");
    }
  }
}

/** What the public site shows: active items whose client (if any) still consents. */
export function publicPortfolio(items: PortfolioItem[], clients: Client[]) {
  const consenting = new Set(clients.filter((client) => client.portfolioConsent === true).map((client) => client.id));
  return items.filter(
    (item) => item.active && (item.subject !== "client" || (item.clientId && consenting.has(item.clientId)))
  );
}
