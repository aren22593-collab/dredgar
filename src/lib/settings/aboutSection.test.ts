import { describe, expect, it } from "vitest";
import { aboutSectionSchema } from "@/lib/validation/schemas";
import { aboutStatsFor, defaultAboutSection, resolveAboutSection } from "./aboutSection";

describe("About me section", () => {
  it("shows the starting texts until the doctor saves his own", () => {
    const section = resolveAboutSection({});
    expect(section).toEqual(defaultAboutSection());
    expect(section.title.hy).toBe("Բժշկի մասին");
    expect(section.stats.length).toBe(4);
  });

  it("uses the saved texts, hides empty highlights per language", () => {
    const section = resolveAboutSection({
      aboutSection: {
        title: { hy: "Իմ մասին", ru: "Обо мне", en: "About me" },
        body: { hy: "", ru: "Текст", en: "" },
        note: { hy: "", ru: "", en: "" },
        stats: [
          { hy: "20 տարի", ru: "20 лет", en: "" },
          { hy: "", ru: "VIP", en: "VIP" }
        ]
      }
    });
    expect(section.title.ru).toBe("Обо мне");
    expect(section.body.hy).toBe("");
    expect(aboutStatsFor(section, "hy")).toEqual(["20 տարի"]);
    expect(aboutStatsFor(section, "en")).toEqual(["VIP"]);
  });

  it("accepts empty texts and at most 12 highlights", () => {
    const empty = { hy: "", ru: "", en: "" };
    expect(aboutSectionSchema.safeParse({ title: empty, body: empty, note: empty, stats: [] }).success).toBe(true);
    expect(
      aboutSectionSchema.safeParse({ title: empty, body: empty, note: empty, stats: Array(13).fill(empty) }).success
    ).toBe(false);
  });
});
