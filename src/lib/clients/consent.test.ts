import { describe, expect, it, vi } from "vitest";
import { canReceiveMarketing } from "@/lib/sms/smsService";
import type { Client } from "@/types/domain";

// Runs on the empty temp STORAGE_DIR from vitest.setup.ts.
describe("consent from the booking form", () => {
  const base = {
    fullName: "Anna P",
    phone: "+37491555000",
    normalizedPhone: "+37491555000",
    status: "new" as const,
    isVip: false,
    isBlacklisted: false
  };

  it("keeps the data consent and follows the latest offers choice", async () => {
    const { clientsRepository } = await import("@/lib/repositories/clientsRepository");

    const first = await clientsRepository.upsertClientByPhone({
      ...base,
      dataConsentAt: "2026-10-17T10:00:00.000Z",
      dataConsentVersion: "2026-10-17",
      marketingConsent: true
    });
    expect(first.client.marketingConsent).toBe(true);
    expect(canReceiveMarketing(first.client)).toBe(true);

    // Booked again without ticking offers: a refusal.
    const second = await clientsRepository.upsertClientByPhone({
      ...base,
      marketingConsent: false,
      marketingOptOutAt: "2026-10-18T10:00:00.000Z"
    });
    expect(second.client.marketingConsent).toBe(false);
    expect(second.client.marketingOptOutAt).toBe("2026-10-18T10:00:00.000Z");
    expect(second.client.dataConsentAt).toBe("2026-10-17T10:00:00.000Z");
    expect(canReceiveMarketing(second.client)).toBe(false);

    // Ticked again later: subscribed again.
    const third = await clientsRepository.upsertClientByPhone({ ...base, marketingConsent: true });
    expect(third.client.marketingConsent).toBe(true);
    expect(third.client.marketingOptOutAt).toBeUndefined();
  });

  it("offers only with a yes: imported clients (never asked) and the blacklist get none", () => {
    const client = { ...base, id: "c", createdAt: "x", updatedAt: "x" } as Client;
    expect(canReceiveMarketing(client)).toBe(false);
    expect(canReceiveMarketing({ ...client, marketingConsent: false })).toBe(false);
    expect(canReceiveMarketing({ ...client, marketingConsent: true })).toBe(true);
    expect(canReceiveMarketing({ ...client, marketingConsent: true, isBlacklisted: true })).toBe(false);
  });
});

describe("offers and greetings need consent", () => {
  it("a mailing skips imported clients without consent; a direct greeting is refused too", async () => {
    const { appRepository } = await import("@/lib/repositories/appRepository");
    const { sendManualCampaign, sendClientMessage } = await import("@/lib/sms/smsService");
    const stamp = "2025-01-01T00:00:00.000Z";
    const person = (id: string, patch: Partial<Client>): Client => ({
      id,
      fullName: `Client ${id}`,
      phone: `+3749177700${id}`,
      normalizedPhone: `+3749177700${id}`,
      status: "active",
      isVip: false,
      isBlacklisted: false,
      createdAt: stamp,
      updatedAt: stamp,
      ...patch
    });
    await appRepository.updateData((data) => ({
      ...data,
      clients: [
        person("1", { marketingConsent: true }),
        person("2", { source: "import" }),
        person("3", { marketingConsent: false })
      ]
    }));
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const result = await sendManualCampaign({
      clientIds: ["1", "2", "3"],
      type: "loyalty",
      customMessage: "-10%"
    });
    expect(result.total).toBe(3);
    expect(result.skipped).toBe(2);

    const imported = (await appRepository.getData()).clients.find((item) => item.id === "2")!;
    const direct = await sendClientMessage({ type: "birthday", client: imported, ignoreQuietHours: true });
    expect(direct).toEqual({ status: "skipped", reason: "no_marketing_consent" });

    const queue = (await appRepository.getData()).smsQueue;
    expect(queue.map((item) => item.clientId)).toEqual(["1"]);
    info.mockRestore();
  });
});
