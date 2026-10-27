import { describe, expect, it } from "vitest";
import { MESSAGE_CHANNELS, channelOf, migrateChannel } from "./channels";

describe("message channels", () => {
  it("offers SMS, WhatsApp and Telegram only", () => {
    expect(MESSAGE_CHANNELS).toEqual(["sms", "whatsapp", "telegram"]);
  });

  it("migrates the removed Viber channel and unknown values to SMS", () => {
    expect(migrateChannel("viber")).toBe("sms");
    expect(migrateChannel(undefined)).toBe("sms");
    expect(migrateChannel("fax")).toBe("sms");
    expect(migrateChannel("whatsapp")).toBe("whatsapp");
    expect(migrateChannel("telegram")).toBe("telegram");
  });

  it("falls back to SMS when nothing is chosen", () => {
    expect(channelOf({})).toBe("sms");
    expect(channelOf(null)).toBe("sms");
  });
});
