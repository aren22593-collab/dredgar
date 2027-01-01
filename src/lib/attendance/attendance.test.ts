import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi, type MockInstance } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { isValidSmsGateSignature } from "@/lib/sms/gatewaySignature";
import { createDefaultSmsTemplates, renderMessage } from "@/lib/sms/templates";
import { parseAttendanceCallback } from "@/lib/telegram/clientBot";
import { isValidWhatsAppSignature, whatsappTemplateLanguage } from "@/lib/whatsapp/cloudApi";
import type { AppData, Booking, Client } from "@/types/domain";
import { parseReplyText } from "./attendance";

describe("parseReplyText", () => {
  it.each([
    ["1", "yes"],
    [" Да! ", "yes"],
    ["այո", "yes"],
    ["2", "no"],
    ["Не приду.", "no"],
    ["չեմ գա", "no"],
    ["STOP", "stop"],
    ["Стоп", "stop"],
    ["заболела", null],
    ["12", null]
  ])("%j -> %s", (text, expected) => {
    expect(parseReplyText(text)).toBe(expected);
  });
});

describe("reminder text per channel", () => {
  const templates = createDefaultSmsTemplates();
  const variables = { clientName: "Анна", date: "20.10.2026", time: "11:00", doctorName: "Dr. Edgar" };

  it("no longer asks for 1 / 2, in SMS or elsewhere", () => {
    const sms = renderMessage(templates, {
      type: "booking_reminder",
      language: "ru",
      variables,
      channel: "sms",
      interactive: "attendance"
    });
    expect(sms).toBe(
      "Здравствуйте, Анна! С радостью напоминаем, что завтра в 11:00 у вас запись к Dr. Edgar.\nАдрес: https://dredgar.am/map\nС любовью, Dr. Edgar."
    );
    const telegram = renderMessage(templates, {
      type: "booking_reminder",
      language: "ru",
      variables,
      channel: "telegram",
      interactive: "attendance"
    });
    expect(telegram).not.toContain("Ответьте");
  });

  it("an old {{replyHint}} left in an edited text renders as nothing", () => {
    const edited = templates.map((template) =>
      template.type === "booking_reminder" && template.language === "en"
        ? { ...template, body: "See you {{date}}. {{replyHint}}" }
        : template
    );
    expect(
      renderMessage(edited, {
        type: "booking_reminder",
        language: "en",
        variables,
        channel: "sms",
        interactive: "attendance"
      })
    ).toBe("See you 20.10.2026.");
  });

  it("falls back to Armenian when a language template is disabled", () => {
    const disabled = templates.map((template) =>
      template.language === "en" ? { ...template, enabled: false } : template
    );
    expect(
      renderMessage(disabled, { type: "attendance_confirmed", language: "en", variables: {} })
    ).toBe(renderMessage(templates, { type: "attendance_confirmed", language: "hy", variables: {} }));
  });
});

describe("webhook signatures and buttons", () => {
  it("checks SMS gateway signatures with a fresh timestamp", () => {
    const body = '{"event":"sms:received"}';
    const timestamp = "1760000000";
    const signature = createHmac("sha256", "key").update(body + timestamp).digest("hex");
    expect(isValidSmsGateSignature(body, timestamp, signature, "key", 1760000010)).toBe(true);
    expect(isValidSmsGateSignature(body, timestamp, signature, "other", 1760000010)).toBe(false);
    expect(isValidSmsGateSignature(body, timestamp, signature, "key", 1760001000)).toBe(false);
    expect(isValidSmsGateSignature(body, timestamp, signature, "", 1760000010)).toBe(false);
  });

  it("checks WhatsApp signatures", () => {
    const body = '{"entry":[]}';
    const header = `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;
    expect(isValidWhatsAppSignature(body, header, "secret")).toBe(true);
    expect(isValidWhatsAppSignature(body, header, "wrong")).toBe(false);
    expect(isValidWhatsAppSignature(body, null, "secret")).toBe(false);
    expect(isValidWhatsAppSignature(body, header, "")).toBe(false);
  });

  it("reads button payloads and template languages", () => {
    expect(parseAttendanceCallback("att:y:booking_1")).toEqual({ answer: "yes", bookingId: "booking_1" });
    expect(parseAttendanceCallback("att:n:booking_1")).toEqual({ answer: "no", bookingId: "booking_1" });
    expect(parseAttendanceCallback("booking_confirm:x")).toBeNull();
    expect(whatsappTemplateLanguage("ru")).toBe("ru");
  });
});

// ---------------------------------------------------------------------------
// The whole flow on a throwaway data folder (never the project's storage/).
// ---------------------------------------------------------------------------

describe("reminder -> answer -> reason (data copy)", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "edgar-attendance-"));
  // Visit on 2026-10-20 11:00 clinic; reminder at 18:00 the day before (14:00Z).
  const reminderTime = new Date("2026-10-19T14:05:00Z");

  const client = (id: string, patch: Partial<Client>): Client => ({
    id,
    fullName: `Client ${id}`,
    firstName: `Name${id}`,
    phone: patch.normalizedPhone ?? "",
    normalizedPhone: "",
    status: "active",
    isVip: false,
    isBlacklisted: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...patch
  });

  const booking = (id: string, c: Client, startTime: string): Booking => ({
    id,
    clientId: c.id,
    firstName: c.firstName ?? "",
    lastName: "",
    phone: c.normalizedPhone,
    selectedServiceIds: [],
    servicesSnapshot: [],
    totalDurationMinutes: 30,
    totalPrice: 0,
    date: "2026-10-20",
    startTime,
    endTime: startTime.replace(/:00$/, ":30"),
    status: "confirmed",
    createdAt: "2026-10-10T08:00:00.000Z",
    updatedAt: "2026-10-10T08:00:00.000Z"
  });

  let info: MockInstance<typeof console.info>;
  /** Texts that went to the doctor's bot (logged while no bot token is set). */
  const doctorMessages = () =>
    info.mock.calls
      .filter((call) => call[0] === "[MockTelegram] doctor message")
      .map((call) => String((call[1] as { text: string }).text));

  const smsClient = client("c1", { normalizedPhone: "+37491000001", language: "ru", preferredChannel: "sms" });
  const telegramClient = client("c2", {
    normalizedPhone: "+37491000002",
    language: "hy",
    preferredChannel: "telegram"
  });

  beforeAll(() => {
    const data: AppData = {
      ...createDefaultAppData(),
      clients: [smsClient, telegramClient],
      bookings: [booking("b1", smsClient, "11:00"), booking("b2", telegramClient, "12:00")]
    };
    // Real sending switched on, so the Telegram bot (configured below, no
    // network needed) fails for a client who never connected it.
    data.settings = { ...data.settings, smsAutoSendEnabled: true };
    writeFileSync(path.join(dir, "app-data.json"), JSON.stringify(data));
    vi.stubEnv("STORAGE_DIR", dir);
    vi.stubEnv("SMS_PROVIDER", "mock");
    vi.stubEnv("TELEGRAM_CLIENT_BOT_TOKEN", "test-token");
    vi.stubEnv("MESSAGES_AUTO_SEND_ENABLED", "true");
    info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    // The wall clock is the reminder time (outside the quiet hours).
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(reminderTime);
  });

  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("sends reminders at 18:00; Telegram without a connected chat falls back to SMS", async () => {
    const { createDueReminders, dispatchDueMessages } = await import("@/lib/sms/smsService");
    const { appRepository } = await import("@/lib/repositories/appRepository");

    expect(await createDueReminders(reminderTime)).toBe(2);
    await dispatchDueMessages(reminderTime);

    const data = await appRepository.getData();
    const reminders = data.smsQueue.filter((item) => item.type === "booking_reminder");
    const toSms = reminders.find((item) => item.bookingId === "b1")!;
    expect(toSms.status).toBe("sent");
    expect(toSms.message).not.toContain("Ответьте");

    const toTelegram = reminders.find((item) => item.bookingId === "b2" && item.channel === "telegram")!;
    expect(toTelegram.status).toBe("failed");
    const fallback = reminders.find((item) => item.fallbackOf === toTelegram.id)!;
    expect(fallback.channel).toBe("sms");
    expect(fallback.status).toBe("sent");
    expect(fallback.message).not.toContain("Պատասխանեք");

    // An SMS reminder does not ask "will you come?", so nothing waits for an answer.
    expect(data.bookings.find((item) => item.id === "b1")?.attendance).toBeUndefined();
    expect(data.bookings.find((item) => item.id === "b2")?.attendance).toBeUndefined();
    // No second reminder for the same visit.
    expect(await createDueReminders(new Date("2026-10-19T15:00:00Z"))).toBe(0);
  });

  it('an answer to a reminder that asked (Telegram buttons) confirms the visit and thanks the client', async () => {
    const { handleIncomingText } = await import("./attendance");
    const { appRepository } = await import("@/lib/repositories/appRepository");
    // As if both reminders had gone out with answer buttons.
    for (const id of ["b1", "b2"]) {
      await appRepository.updateBooking(id, {
        attendance: { status: "awaiting", askedAt: "2026-10-19T14:05:00.000Z" }
      });
    }

    const result = await handleIncomingText({
      channel: "sms",
      phone: "091 000 001",
      text: "1",
      now: new Date("2026-10-19T15:00:00Z")
    });
    expect(result.handled).toBe("attendance");

    const data = await appRepository.getData();
    expect(data.bookings.find((item) => item.id === "b1")?.attendance?.status).toBe("confirmed");
    expect(data.smsQueue.some((item) => item.type === "attendance_confirmed" && item.bookingId === "b1")).toBe(true);
  });

  it('"2" cancels the visit and frees the time; the reason is not asked, a later text goes to the doctor', async () => {
    const { handleIncomingText } = await import("./attendance");
    const { appRepository } = await import("@/lib/repositories/appRepository");
    const now = new Date("2026-10-19T16:00:00Z");

    const declined = await handleIncomingText({ channel: "sms", phone: "+37491000002", text: "2", now });
    expect(declined.handled).toBe("attendance");

    const data = await appRepository.getData();
    const b2 = data.bookings.find((item) => item.id === "b2")!;
    expect(b2.status).toBe("cancelled");
    expect(b2.cancelledBy).toBe("client");
    expect(b2.attendance?.status).toBe("declined");
    expect(b2.attendance?.reasonAskedAt).toBeUndefined();
    // One "your booking is cancelled" message, without asking for the reason.
    expect(data.smsQueue.some((item) => item.bookingId === "b2" && item.type === "booking_cancelled")).toBe(false);
    const sent = data.smsQueue.find((item) => item.bookingId === "b2" && item.type === "attendance_ask_reason")!;
    expect(sent.message).toContain("չեղարկվեց");
    expect(sent.message).not.toContain("պատճառ");

    // The doctor heard about the cancellation at once.
    const notice = doctorMessages().find((text) => text.includes("Клиент отказался от визита"))!;
    expect(notice).toContain("Запись отменена, время свободно.");
    expect(notice).not.toContain("Причину");

    // A later message is not taken as a reason and nobody is thanked for it.
    const other = await handleIncomingText({ channel: "sms", phone: "+37491000002", text: "Заболела", now });
    expect(other.handled).toBe("none");
    expect((await appRepository.getData()).smsQueue.some((item) => (item.type as string) === "attendance_reason_thanks")).toBe(false);
    // The webhook forwards such a message to the doctor.
    const { handleUnknownClientMessage } = await import("@/lib/messaging/incoming");
    await handleUnknownClientMessage({ channel: "sms", text: "Заболела", client: telegramClient, sender: "+37491000002" });
    expect(doctorMessages().at(-1)).toContain("«Заболела»");
  });

  it("marks reminders without an answer on the morning of the visit", async () => {
    const { markUnansweredReminders } = await import("./attendance");
    const { appRepository } = await import("@/lib/repositories/appRepository");
    await appRepository.updateBooking("b1", { attendance: { status: "awaiting", askedAt: "x" } });

    expect(await markUnansweredReminders(new Date("2026-10-19T19:00:00Z"))).toBe(0); // still the day before
    expect(await markUnansweredReminders(new Date("2026-10-20T05:00:00Z"))).toBe(1);
    const data = await appRepository.getData();
    expect(data.bookings.find((item) => item.id === "b1")?.attendance?.status).toBe("no_response");
  });
});
