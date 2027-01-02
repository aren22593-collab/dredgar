import { describe, expect, it } from "vitest";
import { formatPhoneForDisplay, normalizeEnteredPhone, normalizePhoneNumber } from "@/lib/phone/armenianPhone";

describe("normalizePhoneNumber", () => {
  it.each([
    ["091123456", "+37491123456"],
    ["091 12 34 56", "+37491123456"],
    ["(091) 12-34-56", "+37491123456"],
    ["91123456", "+37491123456"],
    ["37491123456", "+37491123456"],
    ["+374 91 123456", "+37491123456"],
    ["0037491123456", "+37491123456"]
  ])("Armenian %s -> %s", (input, expected) => {
    expect(normalizePhoneNumber(input)).toBe(expected);
  });

  it.each([
    ["+7 916 123-45-67", "+79161234567"],
    ["+1 (212) 555-0100", "+12125550100"],
    ["0079161234567", "+79161234567"]
  ])("keeps the country code of international %s", (input, expected) => {
    expect(normalizePhoneNumber(input)).toBe(expected);
  });

  it.each(["", "   ", "abc", "12", "+", "++37491123456", "374+91123456", "+0123456789", "+1234567890123456"])(
    "rejects %j",
    (input) => {
      expect(normalizePhoneNumber(input)).toBeNull();
    }
  );
});

describe("normalizeEnteredPhone (what people type)", () => {
  it.each([
    ["091123456", "+37491123456"],
    ["098 02 09 00", "+37498020900"],
    ["(091) 12-34-56", "+37491123456"],
    ["91123456", "+37491123456"],
    ["37491123456", "+37491123456"],
    ["+374 98 020900", "+37498020900"],
    ["0037491123456", "+37491123456"],
    ["010 123456", "+37410123456"],
    ["+7 916 123-45-67", "+79161234567"],
    ["+1 (212) 555-0100", "+12125550100"],
    ["+995 555 123 456", "+995555123456"],
    ["+49 30 1234567", "+49301234567"]
  ])("accepts %s -> %s", (input, expected) => {
    expect(normalizeEnteredPhone(input)).toBe(expected);
  });

  it.each([
    // Jan 2027: a client's mistyped number became "+347020900".
    "347020900",
    "+347020900",
    "+374 98 02090",
    "+374 98 0209001",
    "374980209001",
    "+374 02 123456",
    "+374 88 123456",
    "79161234567",
    "+7 916 123 45",
    "+44 20 7946",
    "12",
    ""
  ])("rejects %j", (input) => {
    expect(normalizeEnteredPhone(input)).toBeNull();
  });

  it("shows Armenian numbers the way people read them", () => {
    expect(formatPhoneForDisplay("+37498020900")).toBe("+374 98 020900");
    expect(formatPhoneForDisplay("+79161234567")).toBe("+79161234567");
  });
});

describe("the site's booking request", () => {
  it("is refused with a mistyped phone number", async () => {
    const { bookingRequestSchema } = await import("@/lib/validation/schemas");
    const request = (phone: string) => ({
      firstName: "Թեստ",
      lastName: "Համար",
      phone,
      selectedServiceIds: ["consultation-primary"],
      selectedSlot: { date: "2030-01-07", startTime: "12:00", endTime: "12:30" },
      dataConsent: true
    });
    expect(bookingRequestSchema.safeParse(request("347020900")).success).toBe(false);
    expect(bookingRequestSchema.safeParse(request("+347020900")).success).toBe(false);
    const ok = bookingRequestSchema.safeParse(request("098 02 09 00"));
    expect(ok.success && ok.data.phone).toBe("+37498020900");
  });
});
