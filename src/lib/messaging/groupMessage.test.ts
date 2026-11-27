import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import type { Client } from "@/types/domain";
import { sendGroupMessage } from "./groupMessage";

const client = (id: string, patch: Partial<Client> = {}): Client => ({
  id,
  fullName: `Client ${id}`,
  firstName: `Name${id}`,
  phone: `+3749100000${id}`,
  normalizedPhone: `+3749100000${id}`,
  status: "sleeping",
  isVip: false,
  isBlacklisted: false,
  marketingConsent: true,
  preferredChannel: "sms",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...patch
});

const clients = [
  client("1"),
  client("2", { preferredChannel: "telegram" }), // never opened the bot
  client("3", { marketingConsent: undefined }),
  client("4", { normalizedPhone: "", phone: "12" }),
  client("5", { archivedAt: "2026-10-01T00:00:00.000Z" }),
  client("6", { preferredChannel: "whatsapp", whatsappLastInboundAt: "2026-01-01T00:00:00.000Z" })
];

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-26T08:00:00Z")); // 12:00 in Yerevan: not quiet hours
  await appRepository.updateData(() => ({ ...createDefaultAppData(), clients }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const byId = <T extends { clientId: string }>(results: T[]) => new Map(results.map((result) => [result.clientId, result]));

describe("group messages", () => {
  it("offers go only to clients who agreed; info messages go to everyone not archived", async () => {
    const ids = clients.map((item) => item.id);
    const offer = byId(await sendGroupMessage({ clientIds: ids, text: "Скидка 10%", purpose: "offer" }));
    expect(offer.get("1")?.status).toBe("sent");
    expect(offer.get("3")?.status).toBe("skipped_no_consent");
    expect(offer.get("4")?.status).toBe("skipped_invalid_phone");
    expect(offer.get("5")?.status).toBe("skipped_archived");

    const info = byId(await sendGroupMessage({ clientIds: ["3", "5", "missing"], text: "Закрыто", purpose: "info" }));
    expect(info.get("3")?.status).toBe("sent");
    expect(info.get("5")?.status).toBe("skipped_archived");
    expect(info.get("missing")?.status).toBe("not_found");
  });

  it("fills {{clientName}} per client", async () => {
    await sendGroupMessage({ clientIds: ["1"], text: "Здравствуйте, {{clientName}}!", purpose: "info" });
    const [item] = (await appRepository.getData()).smsQueue;
    expect(item.message).toBe("Здравствуйте, Name1!");
    expect(item.type).toBe("group_message");
  });

  it("falls back to SMS when Telegram or WhatsApp cannot deliver", async () => {
    vi.stubEnv("TELEGRAM_CLIENT_BOT_TOKEN", "test-token");
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "test-token");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "123");
    vi.stubEnv("WHATSAPP_AUTO_ENABLED", "true");
    vi.stubEnv("MESSAGES_AUTO_SEND_ENABLED", "true");
    await appRepository.updateSettings({ smsAutoSendEnabled: true });

    const results = byId(await sendGroupMessage({ clientIds: ["2", "6"], text: "Новости", purpose: "info" }));
    expect(results.get("2")).toMatchObject({
      channel: "telegram",
      deliveredBy: "sms",
      status: "sent_sms_fallback",
      error: "Client has not connected the Telegram bot"
    });
    expect(results.get("6")).toMatchObject({ channel: "whatsapp", deliveredBy: "sms", status: "sent_sms_fallback" });
    expect(results.get("6")?.error).toContain("24-hour window");
  });

  it("WhatsApp is manual only: a WhatsApp client gets the automatic message as SMS", async () => {
    // Even with Cloud API keys, nothing goes to WhatsApp without WHATSAPP_AUTO_ENABLED=true.
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "test-token");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "123");
    const [result] = await sendGroupMessage({ clientIds: ["6"], text: "Новости", purpose: "info" });
    expect(result).toMatchObject({ channel: "whatsapp", deliveredBy: "sms", status: "sent" });
    const data = await appRepository.getData();
    expect(data.smsQueue.map((item) => item.channel)).toEqual(["sms"]);
    // The client keeps WhatsApp as the chosen channel.
    expect(data.clients.find((item) => item.id === "6")?.preferredChannel).toBe("whatsapp");
  });

  it("waits for the morning during quiet hours", async () => {
    vi.setSystemTime(new Date("2026-10-26T19:00:00Z")); // 23:00 in Yerevan
    const [result] = await sendGroupMessage({ clientIds: ["1"], text: "Привет", purpose: "info" });
    expect(result.status).toBe("queued");
    expect(result.scheduledAt).toBe("2026-10-27T05:00:00.000Z"); // 09:00 in Yerevan
  });
});
