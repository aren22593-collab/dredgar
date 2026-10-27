import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import { clientsRepository } from "@/lib/repositories/clientsRepository";
import { canReceiveMarketing } from "@/lib/sms/smsService";
import type { Booking, Client } from "@/types/domain";
import { applyClientBulkAction, archiveInactiveClients, inactiveClientIds } from "./clientBulkActions";
import { clientOrigin } from "./clientOrigin";

const client = (id: string, patch: Partial<Client> = {}): Client => ({
  id,
  fullName: `Client ${id}`,
  phone: `+3749100000${id}`,
  normalizedPhone: `+3749100000${id}`,
  status: "active",
  isVip: false,
  isBlacklisted: false,
  marketingConsent: true,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  ...patch
});

const visit = (clientId: string, date: string, status: Booking["status"] = "completed"): Booking => ({
  id: `b_${clientId}_${date}`,
  clientId,
  firstName: "X",
  lastName: "Y",
  phone: `+3749100000${clientId}`,
  selectedServiceIds: [],
  servicesSnapshot: [],
  totalDurationMinutes: 30,
  totalPrice: 1000,
  date,
  startTime: "10:00",
  endTime: "10:30",
  status,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z"
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-26T08:00:00Z"));
  await appRepository.updateData(() => ({
    ...createDefaultAppData(),
    clients: [
      client("1", { source: "booking" }),
      client("2", { source: "manual" }),
      client("3", { source: "excel" }),
      client("4", { status: "blacklist", isBlacklisted: true })
    ],
    bookings: [
      visit("1", "2026-10-01"), // recent visit: active
      visit("2", "2025-01-10"), // last visit long ago: lost -> inactive
      visit("3", "2025-01-10"),
      visit("3", "2026-11-02", "confirmed") // ...but has an upcoming booking: not inactive
      // 4: added in 2024, never visited: lost -> inactive
    ]
  }));
  return () => vi.useRealTimers();
});

const byId = async () => new Map((await appRepository.getData()).clients.map((item) => [item.id, item]));

describe("client origin", () => {
  it("online = booked on the site; everything else was added by the doctor", () => {
    expect(clientOrigin({ source: "booking" })).toBe("online");
    expect(clientOrigin({ source: "manual" })).toBe("doctor");
    expect(clientOrigin({ source: "excel" })).toBe("doctor");
    expect(clientOrigin({})).toBe("doctor");
  });
});

describe("client bulk actions", () => {
  it("archives (soft delete) and restores without losing anything", async () => {
    expect(await applyClientBulkAction("archive", ["1", "2"])).toBe(2);
    expect(await applyClientBulkAction("archive", ["1"])).toBe(0);
    let clients = await byId();
    expect(clients.get("1")?.archivedAt).toBeTruthy();
    expect(clients.size).toBe(4);
    expect(canReceiveMarketing(clients.get("1")!)).toBe(false);

    expect(await applyClientBulkAction("restore", ["1"])).toBe(1);
    clients = await byId();
    expect(clients.get("1")?.archivedAt).toBeUndefined();
    expect(clients.get("2")?.archivedAt).toBeTruthy();
  });

  it("adds to and removes from the blacklist", async () => {
    await applyClientBulkAction("blacklist", ["1"]);
    expect((await byId()).get("1")).toMatchObject({ blacklistMode: "on", isBlacklisted: true });
    await applyClientBulkAction("unblacklist", ["1", "4"]);
    const clients = await byId();
    expect(clients.get("1")).toMatchObject({ blacklistMode: "off", isBlacklisted: false });
    expect(clients.get("4")).toMatchObject({ blacklistMode: "off", isBlacklisted: false, status: "active" });
  });

  it("'remove all inactive' archives only lost clients without an upcoming booking", async () => {
    expect((await inactiveClientIds(await appRepository.getData())).sort()).toEqual(["2", "4"]);
    expect((await archiveInactiveClients()).sort()).toEqual(["2", "4"]);
    const clients = await byId();
    expect(clients.get("1")?.archivedAt).toBeUndefined();
    expect(clients.get("3")?.archivedAt).toBeUndefined();
    expect(inactiveClientIds(await appRepository.getData())).toEqual([]);
  });

  it("a new booking brings an archived client back", async () => {
    await applyClientBulkAction("archive", ["2"]);
    await clientsRepository.upsertClientByPhone({
      fullName: "Client 2",
      phone: "+37491000002",
      normalizedPhone: "+37491000002",
      status: "active",
      isVip: false,
      isBlacklisted: false,
      source: "booking"
    });
    const restored = (await byId()).get("2");
    expect(restored?.archivedAt).toBeUndefined();
    // The origin stays as it was first recorded.
    expect(restored?.source).toBe("manual");
  });
});
