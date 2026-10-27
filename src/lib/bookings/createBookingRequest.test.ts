import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAvailability } from "@/lib/availability/getAvailability";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import type { Client } from "@/types/domain";
import { createBookingRequest } from "./createBookingRequest";

const NOW = new Date("2026-10-26T08:00:00Z"); // Monday 12:00 in Yerevan
const PHONE = "+37491222333";
const OLD = "2026-01-10T00:00:00.000Z";

const known: Client = {
  id: "client_known",
  fullName: "Anna Petrosyan",
  firstName: "Anna",
  lastName: "Petrosyan",
  phone: PHONE,
  normalizedPhone: PHONE,
  comment: "Allergic to lidocaine",
  status: "active",
  isVip: false,
  isBlacklisted: false,
  preferredChannel: "sms",
  language: "hy",
  marketingConsent: false,
  marketingOptOutAt: OLD,
  createdAt: OLD,
  updatedAt: OLD
};

async function book(patch: Partial<Parameters<typeof createBookingRequest>[0]> = {}) {
  const { slots } = await getAvailability({ selectedServiceIds: ["consultation-primary"], dateFrom: "2026-10-28", limit: 1 });
  return createBookingRequest({
    firstName: "Someone",
    lastName: "Else",
    phone: PHONE,
    selectedServiceIds: ["consultation-primary"],
    selectedSlot: slots[0],
    comment: "typed on the site",
    preferredChannel: "telegram",
    language: "en",
    dataConsent: true,
    marketingConsent: true,
    ...patch
  });
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("TELEGRAM_CLIENT_BOT_USERNAME", "edgar_clients_bot");
  await appRepository.updateData(() => ({ ...createDefaultAppData(), bookings: [], clients: [known] }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("a booking from the site with a phone the clinic already knows", () => {
  it("does not rename the card, replace the comment, give back offers or switch to an unproven Telegram", async () => {
    const result = await book();
    const client = (await appRepository.getData()).clients.find((item) => item.id === known.id)!;

    expect(client).toMatchObject({
      fullName: "Anna Petrosyan",
      firstName: "Anna",
      comment: "Allergic to lidocaine",
      preferredChannel: "sms",
      language: "hy",
      marketingConsent: false
    });
    // The booking keeps what was typed, for the doctor to see.
    expect(result.booking).toMatchObject({ firstName: "Someone", comment: "typed on the site", clientId: known.id });
    // The Telegram link is never shown on the page; it goes to the phone by SMS.
    expect(result.telegramLinkSentBySms).toBe(true);
    expect(JSON.stringify(result)).not.toContain("t.me");
    const sms = (await appRepository.getData()).smsQueue.find((item) => item.type === "custom" && item.phone === PHONE);
    expect(sms?.channel).toBe("sms");
    expect(sms?.message).toContain(`https://t.me/edgar_clients_bot?start=${client.telegramLinkToken}`);
  });

  it("still lets the client withdraw offers", async () => {
    await appRepository.updateData((data) => ({
      ...data,
      clients: [{ ...known, marketingConsent: true, marketingOptOutAt: undefined }]
    }));
    await book({ marketingConsent: false, preferredChannel: "sms" });
    const client = (await appRepository.getData()).clients.find((item) => item.id === known.id)!;
    expect(client.marketingConsent).toBe(false);
  });

  it("a known card already on Telegram, without a channel in the request, still gets the link only by SMS", async () => {
    await appRepository.updateData((data) => ({ ...data, clients: [{ ...known, preferredChannel: "telegram" }] }));
    const result = await book({ preferredChannel: undefined });
    expect(JSON.stringify(result)).not.toContain("t.me");
    const client = (await appRepository.getData()).clients.find((item) => item.id === known.id)!;
    const sms = (await appRepository.getData()).smsQueue.find((item) => item.type === "custom" && item.phone === PHONE);
    expect(sms?.message).toContain(`https://t.me/edgar_clients_bot?start=${client.telegramLinkToken}`);
  });

  it("a new phone gets its card from the form; the Telegram link goes by SMS and the answer looks the same", async () => {
    const result = await book({ phone: "+37491444555" });
    const data = await appRepository.getData();
    const client = data.clients.find((item) => item.normalizedPhone === "+37491444555")!;
    expect(client).toMatchObject({ firstName: "Someone", preferredChannel: "telegram", language: "en", marketingConsent: true });
    expect(result.telegramLinkSentBySms).toBe(true);
    expect(JSON.stringify(result)).not.toContain("t.me");
    const sms = data.smsQueue.find((item) => item.type === "custom" && item.phone === "+37491444555");
    expect(sms?.message).toContain(`https://t.me/edgar_clients_bot?start=${client.telegramLinkToken}`);
  });
});
