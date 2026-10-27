import { writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi, type MockInstance } from "vitest";
import { birthdayInYear, isBirthdayThisMonth, isBirthdayWithin } from "@/lib/clients/birthdays";
import { DEFAULT_CLIENT_RULES, getClientStats } from "@/lib/clients/clientSegments";
import { createDefaultAppData } from "@/lib/data/defaultData";
import type { Client } from "@/types/domain";
import { birthdayGiftFor, findBirthdays } from "./birthdayJob";

const client = (id: string, patch: Partial<Client>): Client => ({
  id,
  fullName: `Client ${id}`,
  firstName: `Name${id}`,
  phone: `+3749100000${id}`,
  normalizedPhone: `+3749100000${id}`,
  status: "active",
  isVip: false,
  isBlacklisted: false,
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-01-01T00:00:00.000Z",
  ...patch
});

describe("birthday dates", () => {
  it("moves 29 February to 28 February in other years", () => {
    expect(birthdayInYear("1992-02-29", 2026)).toBe("2026-02-28");
    expect(birthdayInYear("1992-02-29", 2028)).toBe("2028-02-29");
    expect(birthdayInYear("", 2026)).toBe("");
  });

  it("finds birthdays in the next days and this month, across the new year", () => {
    expect(isBirthdayWithin("1990-01-02", "2026-12-30", 7)).toBe(true);
    expect(isBirthdayWithin("1990-01-10", "2026-12-30", 7)).toBe(false);
    expect(isBirthdayThisMonth("1990-10-31", "2026-10-01")).toBe(true);
  });

  it("lists today and the next three days", () => {
    const plan = findBirthdays(
      [client("1", { birthDate: "1990-10-20" }), client("2", { birthDate: "1985-10-23" }), client("3", { birthDate: "1985-10-24" })],
      "2026-10-20"
    );
    expect(plan.today.map((item) => item.id)).toEqual(["1"]);
    expect(plan.soon.map((item) => [item.client.id, item.date])).toEqual([["2", "2026-10-23"]]);
  });

  it("gives the discount from the settings for the set number of days", () => {
    expect(birthdayGiftFor("2026-10-20", DEFAULT_CLIENT_RULES)).toEqual({
      year: 2026,
      percent: 10,
      validUntil: "2026-11-02"
    });
  });
});

describe("birthday morning (data copy)", () => {
  const now = new Date("2026-10-20T05:00:00Z"); // 09:00 clinic
  let info: MockInstance<typeof console.info>;
  const doctorMessages = () =>
    info.mock.calls
      .filter((call) => call[0] === "[MockTelegram] doctor message")
      .map((call) => String((call[1] as { text: string }).text));

  beforeAll(() => {
    const data = {
      ...createDefaultAppData(),
      clients: [
        client("1", { birthDate: "1990-10-20", language: "ru", preferredChannel: "sms", marketingConsent: true }),
        client("2", { birthDate: "1991-10-20", marketingConsent: false }),
        client("3", { birthDate: "1985-10-22" }),
        // From the Excel import: consent never asked.
        client("4", { birthDate: "1988-10-20", source: "import" })
      ]
    };
    writeFileSync(path.join(process.env.STORAGE_DIR!, "app-data.json"), JSON.stringify(data));
    info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
  });

  afterAll(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("greets once a year with the discount, respects STOP, tells the doctor", async () => {
    const { runBirthdayMorning } = await import("./birthdayJob");
    const { appRepository } = await import("@/lib/repositories/appRepository");

    expect(await runBirthdayMorning(now)).toEqual(["1"]);
    const data = await appRepository.getData();
    const greetings = data.smsQueue.filter((item) => item.type === "birthday");
    expect(greetings).toHaveLength(1);
    expect(greetings[0].clientId).toBe("1");
    expect(greetings[0].message).toBe(
      "Name1, поздравляем вас с днём рождения! Dr. Edgar дарит вам скидку 10% — она действует до 02.11.2026."
    );

    // The imported client without consent gets no greeting either, but the doctor is told.
    const four = data.clients.find((item) => item.id === "4")!;
    expect(four.birthdayGift?.percent).toBe(10);
    expect(greetings.some((item) => item.clientId === "4")).toBe(false);
    expect(data.smsQueue.some((item) => item.clientId === "4")).toBe(false);

    // Both get the discount; the one who wrote STOP gets no greeting.
    const one = data.clients.find((item) => item.id === "1")!;
    const two = data.clients.find((item) => item.id === "2")!;
    expect(one.birthdayGift).toEqual({ year: 2026, percent: 10, validUntil: "2026-11-02" });
    expect(two.birthdayGift?.percent).toBe(10);
    expect(getClientStats(two, [], "2026-10-25").discount).toEqual({ percent: 10, source: "birthday" });

    const text = doctorMessages().at(-1)!;
    expect(text).toContain("Client 1, 36");
    expect(text).toContain("поздравление со скидкой 10% отправлено");
    expect(text).toContain("нет согласия на поздравления");
    expect(text).toContain("Скоро:");
    expect(text).toContain("Client 3, 41");

    // A second run the same day sends nothing new.
    await runBirthdayMorning(now);
    const again = (await appRepository.getData()).smsQueue.filter((item) => item.type === "birthday");
    expect(again).toHaveLength(1);
  });
});
