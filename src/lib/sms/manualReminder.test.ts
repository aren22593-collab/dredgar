import { describe, expect, it } from "vitest";
import { adjustReminderDay } from "./smsService";

// 12:00 in Yerevan on Jan 2, 2027.
const now = new Date("2027-01-02T08:00:00Z");
const hy = "Սիրով հիշեցնում ենք Ձեզ, որ վաղը ժամը 15:00-ին Դուք ունեք այցի ամրագրում";

describe("adjustReminderDay (manual reminder)", () => {
  it("keeps 'tomorrow' for a visit tomorrow", () => {
    expect(adjustReminderDay(hy, "2027-01-03", "hy", now)).toBe(hy);
  });

  it("says 'today' for a visit today", () => {
    expect(adjustReminderDay(hy, "2027-01-02", "hy", now)).toContain("որ այսօր ժամը 15:00-ին");
    expect(adjustReminderDay("что завтра в 15:00 у вас", "2027-01-02", "ru", now)).toBe("что сегодня в 15:00 у вас");
  });

  it("writes the date for a later visit", () => {
    expect(adjustReminderDay(hy, "2027-01-05", "hy", now)).toContain("որ 05.01.2027, ժամը 15:00-ին");
    expect(adjustReminderDay("that tomorrow at 15:00 you", "2027-01-05", "en", now)).toBe("that on 05.01.2027 at 15:00 you");
  });

  it("leaves a text without the word as it is", () => {
    expect(adjustReminderDay("Ձեր այցը 05.01.2027", "2027-01-05", "hy", now)).toBe("Ձեր այցը 05.01.2027");
  });
});
