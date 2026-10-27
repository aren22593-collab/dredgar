import { PRIVACY_POLICY_VERSION } from "@/data/privacyPolicy";
import type { Client, ConsentChannel, ConsentKind, ConsentRecord } from "@/types/domain";

/**
 * The consent journal of a client. Every change is appended (never edited),
 * and the current-state fields on the client (dataConsentAt,
 * marketingConsent, photosConsent, portfolioConsent) are kept in step.
 */

export type ConsentChange = { kind: ConsentKind; granted: boolean };

/** The current answer for one kind: from the client's fields (undefined = never asked). */
export function currentConsent(client: Client, kind: ConsentKind): boolean | undefined {
  switch (kind) {
    case "data":
      return client.dataConsentAt ? true : undefined;
    case "marketing":
      return client.marketingConsent;
    case "photos":
      return client.photosConsent;
    case "portfolio":
      return client.portfolioConsent;
  }
}

/**
 * Appends the changes that differ from the current state (a repeated "yes"
 * on the next booking is still logged for data consent: it is a new
 * agreement to the policy in force). Returns the client unchanged when there
 * is nothing to record.
 */
export function applyConsents(
  client: Client,
  changes: ConsentChange[],
  channel: ConsentChannel,
  at: string = new Date().toISOString(),
  policyVersion: string = PRIVACY_POLICY_VERSION
): Client {
  const records: ConsentRecord[] = [];
  let next: Client = { ...client };

  for (const change of changes) {
    const current = currentConsent(next, change.kind);
    const repeatedDataConsent =
      change.kind === "data" && change.granted && next.dataConsentVersion !== policyVersion;
    if (current === change.granted && !repeatedDataConsent) {
      continue;
    }

    records.push({ kind: change.kind, granted: change.granted, at, channel, policyVersion });
    switch (change.kind) {
      case "data":
        next = change.granted
          ? { ...next, dataConsentAt: at, dataConsentVersion: policyVersion }
          : { ...next, dataConsentAt: undefined, dataConsentVersion: undefined };
        break;
      case "marketing":
        next = {
          ...next,
          marketingConsent: change.granted,
          marketingOptOutAt: change.granted ? undefined : at
        };
        break;
      case "photos":
        next = { ...next, photosConsent: change.granted };
        break;
      case "portfolio":
        next = { ...next, portfolioConsent: change.granted };
        break;
    }
  }

  return records.length ? { ...next, consents: [...(client.consents ?? []), ...records] } : client;
}

/**
 * Clients saved before the journal: their consent fields become the first
 * records (the date and policy version they were given with). Idempotent:
 * a client that already has a journal is returned as is.
 */
export function migrateConsentJournal(client: Client): Client {
  if (client.consents) {
    return client;
  }

  const records: ConsentRecord[] = [];
  if (client.dataConsentAt) {
    records.push({
      kind: "data",
      granted: true,
      at: client.dataConsentAt,
      channel: "website",
      policyVersion: client.dataConsentVersion ?? "unknown"
    });
  }
  if (client.marketingConsent !== undefined) {
    records.push({
      kind: "marketing",
      granted: client.marketingConsent,
      at: (client.marketingConsent ? client.dataConsentAt : client.marketingOptOutAt) ?? client.updatedAt,
      channel: "website",
      policyVersion: client.dataConsentVersion ?? "unknown"
    });
  }

  return { ...client, consents: records };
}
