import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { appRepository } from "@/lib/repositories/appRepository";
import { sendBookingLinkAutoReply } from "./smsAutoReply";

const KNOWN = "+37477123456";
const NOW = new Date("2026-10-26T10:00:00Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * 3600 * 1000);

beforeEach(async () => {
  vi.stubEnv("PUBLIC_SITE_URL", "https://dredgar.am");
  await appRepository.updateData(() => ({
    ...createDefaultAppData(),
    smsLogs: [
      {
        id: "log_1",
        type: "booking_reminder",
        channel: "sms",
        phone: KNOWN,
        message: "Reminder",
        status: "sent",
        provider: "mock",
        createdAt: "2026-10-20T10:00:00.000Z"
      }
    ]
  }));
});

afterEach(() => vi.unstubAllEnvs());

const autoReplies = async () =>
  (await appRepository.getData()).smsQueue.filter((item) => item.type === "sms_auto_reply");

describe("SMS auto-reply with the booking link", () => {
  it("answers a client the app has texted, in Armenian, with the link", async () => {
    expect(await sendBookingLinkAutoReply({ sender: "077 123456", now: NOW })).toEqual({ sent: true });
    const [reply] = await autoReplies();
    expect(reply.phone).toBe(KNOWN);
    expect(reply.channel).toBe("sms");
    expect(reply.message).toBe("Կարող եք գրանցվել այս հղումով՝ https://dredgar.am/#booking");
  });

  it("answers at most once per number in 24 hours (no reply loops)", async () => {
    await sendBookingLinkAutoReply({ sender: KNOWN, now: NOW });
    expect(await sendBookingLinkAutoReply({ sender: KNOWN, now: hoursLater(1) })).toEqual({
      sent: false,
      reason: "already_replied"
    });
    expect(await sendBookingLinkAutoReply({ sender: KNOWN, now: hoursLater(23.9) })).toMatchObject({ sent: false });
    expect(await autoReplies()).toHaveLength(1);
    expect(await sendBookingLinkAutoReply({ sender: KNOWN, now: hoursLater(24.1) })).toEqual({ sent: true });
    expect(await autoReplies()).toHaveLength(2);
  });

  it("two messages at the same moment still get one reply", async () => {
    const results = await Promise.all([
      sendBookingLinkAutoReply({ sender: KNOWN, now: NOW }),
      sendBookingLinkAutoReply({ sender: KNOWN, now: NOW })
    ]);
    expect(results.filter((result) => result.sent)).toHaveLength(1);
    expect(await autoReplies()).toHaveLength(1);
  });

  it("ignores numbers the app never texted, invalid senders, and works without a site address", async () => {
    expect(await sendBookingLinkAutoReply({ sender: "+37499000000", now: NOW })).toEqual({
      sent: false,
      reason: "not_our_contact"
    });
    expect(await sendBookingLinkAutoReply({ sender: "BANK", now: NOW })).toEqual({
      sent: false,
      reason: "invalid_sender"
    });
    vi.stubEnv("PUBLIC_SITE_URL", "");
    expect(await sendBookingLinkAutoReply({ sender: KNOWN, now: NOW })).toEqual({
      sent: false,
      reason: "no_booking_link"
    });
    expect(await autoReplies()).toHaveLength(0);
  });
});
