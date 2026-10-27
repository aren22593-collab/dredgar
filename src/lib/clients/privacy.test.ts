import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { PRIVACY_POLICY_VERSION } from "@/data/privacyPolicy";
import { applyConsents, migrateConsentJournal } from "./consents";
import { anonymizeClientData, ANONYMIZED_MESSAGE } from "./clientPrivacy";
import { getClientStats, isRetentionDue, DEFAULT_CLIENT_RULES } from "./clientSegments";
import { assertPortfolioConsent, publicPortfolio } from "@/lib/portfolio/portfolioConsent";
import type { AppData, Booking, Client, ClientPhoto, PortfolioItem } from "@/types/domain";
import type { SmsLog, SmsQueueItem } from "@/types/sms";

// Runs on the empty temp STORAGE_DIR from vitest.setup.ts.
const stamp = "2025-01-01T00:00:00.000Z";
const client = (id: string, patch: Partial<Client> = {}): Client => ({
  id,
  fullName: `Client ${id}`,
  phone: `+3749100000${id}`,
  normalizedPhone: `+3749100000${id}`,
  status: "active",
  isVip: false,
  isBlacklisted: false,
  createdAt: stamp,
  updatedAt: stamp,
  ...patch
});
const booking = (id: string, clientId: string, patch: Partial<Booking> = {}): Booking => ({
  id,
  clientId,
  firstName: "Anna",
  lastName: "Petrosyan",
  phone: "+37491000001",
  selectedServiceIds: ["s1"],
  servicesSnapshot: [],
  totalDurationMinutes: 30,
  totalPrice: 20000,
  date: "2026-01-10",
  startTime: "10:00",
  endTime: "10:30",
  comment: "allergy to lidocaine",
  status: "completed",
  createdAt: stamp,
  updatedAt: stamp,
  ...patch
});

describe("consent journal", () => {
  it("records each change with time, channel and policy version, and skips repeats", () => {
    let anna = applyConsents(
      client("1"),
      [
        { kind: "data", granted: true },
        { kind: "marketing", granted: true }
      ],
      "website",
      "2026-10-18T08:00:00.000Z"
    );
    expect(anna.dataConsentVersion).toBe(PRIVACY_POLICY_VERSION);
    expect(anna.marketingConsent).toBe(true);
    expect(anna.consents).toEqual([
      { kind: "data", granted: true, at: "2026-10-18T08:00:00.000Z", channel: "website", policyVersion: PRIVACY_POLICY_VERSION },
      { kind: "marketing", granted: true, at: "2026-10-18T08:00:00.000Z", channel: "website", policyVersion: PRIVACY_POLICY_VERSION }
    ]);

    // The same answers again: nothing new.
    expect(applyConsents(anna, [{ kind: "marketing", granted: true }], "website")).toBe(anna);

    // STOP by SMS, then photos in the clinic.
    anna = applyConsents(anna, [{ kind: "marketing", granted: false }], "sms", "2026-10-19T08:00:00.000Z");
    anna = applyConsents(anna, [{ kind: "photos", granted: true }], "clinic", "2026-10-20T08:00:00.000Z");
    expect(anna.marketingConsent).toBe(false);
    expect(anna.marketingOptOutAt).toBe("2026-10-19T08:00:00.000Z");
    expect(anna.photosConsent).toBe(true);
    expect(anna.portfolioConsent).toBeUndefined();
    expect(anna.consents?.map((record) => `${record.kind}:${record.granted}:${record.channel}`)).toEqual([
      "data:true:website",
      "marketing:true:website",
      "marketing:false:sms",
      "photos:true:clinic"
    ]);
  });

  it("a new policy version makes a repeated data consent a new record", () => {
    const old = applyConsents(client("1"), [{ kind: "data", granted: true }], "website", stamp, "2026-10-17");
    const again = applyConsents(old, [{ kind: "data", granted: true }], "website", "2026-11-01T00:00:00.000Z");
    expect(again.consents).toHaveLength(2);
    expect(again.dataConsentVersion).toBe(PRIVACY_POLICY_VERSION);
  });

  it("turns consents stored before the journal into its first records, once", () => {
    const legacy = client("1", {
      dataConsentAt: "2026-10-17T10:00:00.000Z",
      dataConsentVersion: "2026-10-17",
      marketingConsent: false,
      marketingOptOutAt: "2026-10-18T10:00:00.000Z"
    });
    const migrated = migrateConsentJournal(legacy);
    expect(migrated.consents).toEqual([
      { kind: "data", granted: true, at: "2026-10-17T10:00:00.000Z", channel: "website", policyVersion: "2026-10-17" },
      { kind: "marketing", granted: false, at: "2026-10-18T10:00:00.000Z", channel: "website", policyVersion: "2026-10-17" }
    ]);
    expect(migrateConsentJournal(migrated)).toBe(migrated);
    expect(migrateConsentJournal(client("2")).consents).toEqual([]);
  });

  it("the booking form and STOP write to the journal", async () => {
    const { clientsRepository } = await import("@/lib/repositories/clientsRepository");
    const { handleMarketingStop } = await import("@/lib/messaging/incoming");
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { client: created } = await clientsRepository.upsertClientByPhone({
      fullName: "Mari K",
      phone: "+37477123456",
      normalizedPhone: "+37477123456",
      status: "new",
      isVip: false,
      isBlacklisted: false
    });
    const consented = await clientsRepository.addConsents(
      created.id,
      [
        { kind: "data", granted: true },
        { kind: "marketing", granted: true }
      ],
      "website"
    );
    await handleMarketingStop("telegram")(consented!);
    const stored = await clientsRepository.getClientById(created.id);
    expect(stored?.marketingConsent).toBe(false);
    expect(stored?.consents?.map((record) => `${record.kind}:${record.granted}:${record.channel}`)).toEqual([
      "data:true:website",
      "marketing:true:website",
      "marketing:false:telegram"
    ]);

    // A second STOP changes nothing and gets no second confirmation (no loop with an auto-responder).
    const { appRepository } = await import("@/lib/repositories/appRepository");
    const confirmations = async () =>
      (await appRepository.getData()).smsQueue.filter((item) => item.type === "marketing_stopped" && item.clientId === created.id)
        .length;
    const before = await confirmations();
    await handleMarketingStop("telegram")(stored!);
    expect(await confirmations()).toBe(before);
    expect((await clientsRepository.getClientById(created.id))?.consents).toHaveLength(3);
    info.mockRestore();
  });
});

describe("portfolio needs the separate consent", () => {
  const item = (patch: Partial<PortfolioItem>): PortfolioItem => ({
    id: "p1",
    imageUrl: "/media/portfolio/a.webp",
    title: { hy: "a", ru: "a", en: "a" },
    order: 1,
    active: true,
    ...patch
  });
  const clients = [client("1", { photosConsent: true }), client("2", { photosConsent: true, portfolioConsent: true })];

  it("refuses a new client photo without portfolio consent, even with photo consent", () => {
    expect(() => assertPortfolioConsent([item({ subject: "client", clientId: "1" })], [], clients)).toThrow(
      "Portfolio consent required"
    );
    expect(() => assertPortfolioConsent([item({})], [], clients)).toThrow("Portfolio photo subject required");
    expect(() => assertPortfolioConsent([item({ subject: "client", clientId: "2" })], [], clients)).not.toThrow();
    expect(() => assertPortfolioConsent([item({ subject: "no_client" })], [], clients)).not.toThrow();
  });

  it("keeps older unchanged items, hides a client photo once consent is withdrawn", () => {
    const legacy = item({ id: "old" });
    expect(() => assertPortfolioConsent([legacy], [legacy], clients)).not.toThrow();
    const shown = item({ id: "p2", subject: "client", clientId: "2" });
    expect(publicPortfolio([shown, legacy], clients).map((entry) => entry.id)).toEqual(["p2", "old"]);
    const withdrawn = [clients[0], { ...clients[1], portfolioConsent: false }];
    expect(publicPortfolio([shown, legacy], withdrawn).map((entry) => entry.id)).toEqual(["old"]);
  });
});

describe("delete / anonymize a client", () => {
  const photo: ClientPhoto = {
    id: "ph1",
    clientId: "1",
    url: "/api/admin/clients/1/photos/ph1/file",
    fileName: "1_photo.jpg",
    originalName: "before.jpg",
    mimeType: "image/jpeg",
    size: 3,
    category: "before",
    date: "2026-01-10",
    createdAt: stamp,
    updatedAt: stamp
  };
  const sent: SmsQueueItem = {
    id: "q1",
    type: "booking_reminder",
    clientId: "1",
    bookingId: "b1",
    phone: "+37491000001",
    message: "Hello Anna, see you tomorrow",
    scheduledAt: stamp,
    status: "sent",
    attempts: 1,
    createdAt: stamp,
    updatedAt: stamp
  };
  const log: SmsLog = {
    id: "l1",
    type: "booking_reminder",
    clientId: "1",
    bookingId: "b1",
    phone: "+37491000001",
    message: "Hello Anna",
    status: "sent",
    provider: "mock",
    createdAt: stamp
  };
  const build = (): AppData => ({
    ...createDefaultAppData(),
    clients: [client("1", { photosConsent: true, portfolioConsent: true }), client("2")],
    bookings: [
      booking("b1", "1", { attendance: { status: "declined", askedAt: stamp, reason: "sick" } }),
      booking("b2", "2", { firstName: "Other" })
    ],
    clientNotes: [{ id: "n1", clientId: "1", text: "private", pinned: false, createdAt: stamp, updatedAt: stamp } as AppData["clientNotes"][number]],
    clientProcedureRecords: [{ id: "r1", clientId: "1", date: "2026-01-10", serviceName: "Botox", createdAt: stamp, updatedAt: stamp } as AppData["clientProcedureRecords"][number]],
    clientPhotos: [photo],
    smsQueue: [sent, { ...sent, id: "q2", status: "scheduled" }],
    smsLogs: [log],
    portfolio: [
      { id: "p1", imageUrl: "/media/portfolio/x.webp", title: { hy: "", ru: "", en: "" }, order: 1, active: true, subject: "client", clientId: "1" }
    ]
  });

  it("removes the person, keeps the bookings for statistics without who it was", () => {
    const result = anonymizeClientData(build(), "1")!;
    const data = result.data;
    expect(data.clients.map((item) => item.id)).toEqual(["2"]);
    expect(data.clientNotes).toEqual([]);
    expect(data.clientProcedureRecords).toEqual([]);
    expect(data.clientPhotos).toEqual([]);
    expect(data.portfolio).toEqual([]);

    const kept = data.bookings.find((item) => item.id === "b1")!;
    expect(kept).toMatchObject({ status: "completed", totalPrice: 20000, date: "2026-01-10", phone: "", lastName: "" });
    expect(kept.clientId).toBeUndefined();
    expect(kept.comment).toBeUndefined();
    expect(kept.attendance?.reason).toBeUndefined();
    expect(JSON.stringify(kept)).not.toContain("Anna");
    expect(data.bookings.find((item) => item.id === "b2")?.firstName).toBe("Other");

    expect(data.smsQueue.map((item) => item.id)).toEqual(["q1"]);
    expect(data.smsQueue[0]).toMatchObject({ phone: "", message: ANONYMIZED_MESSAGE });
    expect(data.smsLogs[0]).toMatchObject({ phone: "", message: ANONYMIZED_MESSAGE });
    expect(result.photoFiles).toEqual(["1_photo.jpg"]);
    expect(result.portfolioImages).toEqual(["/media/portfolio/x.webp"]);
    expect(result.summary).toEqual({ bookings: 1, photos: 1, notes: 1, procedures: 1, messages: 3, portfolio: 1 });
  });

  it("downloads everything as a ZIP, then erases the client and the photo file, and logs both", async () => {
    const storage = process.env.STORAGE_DIR!;
    const { appRepository } = await import("@/lib/repositories/appRepository");
    await appRepository.updateData(() => build());
    mkdirSync(path.join(storage, "client-photos"), { recursive: true });
    const photoPath = path.join(storage, "client-photos", "1_photo.jpg");
    writeFileSync(photoPath, Buffer.from([0xff, 0xd8, 0xff]));

    const { buildClientDataArchive, anonymizeClient } = await import("./clientPrivacy");
    const { recordAudit, readAudit } = await import("@/lib/audit/auditLog");

    const archive = await buildClientDataArchive("1");
    expect(archive?.buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(archive?.buffer.includes(Buffer.from("client-data.json"))).toBe(true);
    expect(archive?.buffer.includes(Buffer.from("photos/2026-01-10_1_photo.jpg"))).toBe(true);
    await recordAudit(undefined, { action: "export", target: "client", clientId: "1", details: "all data (zip)" });

    const summary = await anonymizeClient("1");
    expect(summary?.photos).toBe(1);
    expect(existsSync(photoPath)).toBe(false);
    expect((await appRepository.getData()).clients.map((item) => item.id)).toEqual(["2"]);
    await recordAudit(undefined, { action: "anonymize", target: "client", clientId: "1" });

    const entries = await readAudit({ clientId: "1" });
    expect(entries.map((entry) => entry.action)).toEqual(["anonymize", "export"]);
    expect(entries[0]).toMatchObject({ actor: "admin:unknown", ip: "local", target: "client" });
    expect(JSON.stringify(entries)).not.toContain("Anna");
  });
});

describe("retention period", () => {
  it("marks clients without visits for longer than N years, never with a booking ahead", () => {
    const old = client("1", { createdAt: "2019-01-01T00:00:00.000Z" });
    expect(isRetentionDue(old, [], undefined, false, "2026-10-18", 5)).toBe(true);
    expect(isRetentionDue(old, [], "2022-05-01", false, "2026-10-18", 5)).toBe(false);
    expect(isRetentionDue(old, [], undefined, true, "2026-10-18", 5)).toBe(false);
    expect(isRetentionDue(old, [booking("b", "1", { date: "2021-10-19" })], undefined, false, "2026-10-18", 5)).toBe(false);
    expect(isRetentionDue(old, [booking("b", "1", { date: "2021-10-17" })], undefined, false, "2026-10-18", 5)).toBe(true);
    expect(getClientStats(old, [], "2026-10-18", { ...DEFAULT_CLIENT_RULES, retentionYears: 10 }).retentionDue).toBe(false);
  });
});
