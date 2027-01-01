import { describe, expect, it } from "vitest";
import {
  categoriesInUse,
  categoryName,
  defaultServiceCategories,
  fillLocalizedText,
  resolveServiceCategories
} from "@/lib/services/serviceCategories";
import { serviceCategoriesSchema, serviceSchema } from "@/lib/validation/schemas";

describe("service categories", () => {
  it("starts with the nine starting categories and their names in three languages", () => {
    const defaults = defaultServiceCategories();
    expect(defaults.map((category) => category.id)).toEqual([
      "consultation", "fillers", "lips", "botox", "biorevitalization", "collagen", "ultraformer", "mesotherapy", "skincare"
    ]);
    expect(defaults[0].name.hy).toBe("Խորհրդատվություն");
    expect(resolveServiceCategories(undefined)).toEqual(defaults);
    expect(resolveServiceCategories([])).toEqual(defaults);
  });

  it("uses the doctor's names, falls back to another language and then to the id", () => {
    const list = [{ id: "cat-a", name: { hy: "Մազեր", ru: "", en: "Hair" } }];
    expect(categoryName(list, "cat-a", "hy")).toBe("Մազեր");
    expect(categoryName(list, "cat-a", "ru")).toBe("Մազեր");
    expect(categoryName(list, "lips", "en")).toBe("Lips");
    expect(categoryName(list, "unknown", "en")).toBe("unknown");
  });

  it("lists only categories that have something, in the doctor's order, plus unknown ones", () => {
    const list = [
      { id: "b", name: { hy: "B", ru: "B", en: "B" } },
      { id: "a", name: { hy: "A", ru: "A", en: "A" } }
    ];
    expect(categoriesInUse(list, ["a", "x", "b", "a"])).toEqual(["b", "a", "x"]);
  });

  it("fills empty languages from the one that was typed", () => {
    expect(fillLocalizedText({ hy: "", ru: " Волосы ", en: "" })).toEqual({ hy: "Волосы", ru: "Волосы", en: "Волосы" });
  });

  it("validates the list: a name in one language is enough, ids are safe and unique", () => {
    const parsed = serviceCategoriesSchema.parse([{ id: "cat-x1", name: { hy: "Մազեր", ru: "", en: "" } }]);
    expect(parsed[0].name).toEqual({ hy: "Մազեր", ru: "Մազեր", en: "Մազեր" });
    expect(() => serviceCategoriesSchema.parse([{ id: "Bad Id", name: { hy: "x", ru: "", en: "" } }])).toThrow();
    expect(() => serviceCategoriesSchema.parse([{ id: "a", name: { hy: "", ru: "", en: "" } }])).toThrow();
    expect(() =>
      serviceCategoriesSchema.parse([
        { id: "a", name: { hy: "x", ru: "", en: "" } },
        { id: "a", name: { hy: "y", ru: "", en: "" } }
      ])
    ).toThrow();
  });

  it("a treatment needs a name in one language; the description may be empty", () => {
    const service = serviceSchema.parse({
      id: "s1",
      category: "cat-x1",
      name: { hy: "Մազերի խնամք", ru: "", en: "" },
      description: { hy: "", ru: "", en: "" },
      durationMinutes: 45,
      price: 20000,
      active: true
    });
    expect(service.name.en).toBe("Մազերի խնամք");
    expect(() => serviceSchema.parse({ ...service, name: { hy: "", ru: "", en: "" } })).toThrow();
  });
});

describe("saving the categories (delete with moving the treatments)", () => {
  it("moves a deleted category's treatments and works, and refuses a delete without a move", async () => {
    const { writeFileSync } = await import("node:fs");
    const path = await import("node:path");
    const { createDefaultAppData } = await import("@/lib/data/defaultData");
    const { appRepository, CATEGORY_IN_USE } = await import("@/lib/repositories/appRepository");
    const base = createDefaultAppData();
    const lipId = base.services.find((service) => service.category === "lips")!.id;
    writeFileSync(
      path.join(process.env.STORAGE_DIR!, "app-data.json"),
      JSON.stringify({
        ...base,
        portfolio: base.portfolio.map((item, index) => (index === 0 ? { ...item, category: "lips" } : item))
      })
    );
    const withoutLips = defaultServiceCategories().filter((category) => category.id !== "lips");

    await expect(appRepository.saveServiceCategories(withoutLips)).rejects.toThrow(CATEGORY_IN_USE);

    const data = await appRepository.saveServiceCategories(withoutLips, { lips: "fillers" });
    expect(data.settings.serviceCategories?.map((category) => category.id)).not.toContain("lips");
    expect(data.services.find((service) => service.id === lipId)?.category).toBe("fillers");
    expect(data.services.some((service) => service.category === "lips")).toBe(false);
    expect(data.portfolio[0].category).toBe("fillers");
  });
});
