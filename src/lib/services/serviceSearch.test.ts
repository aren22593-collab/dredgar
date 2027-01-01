import { describe, expect, it } from "vitest";
import { defaultServices } from "@/data/services";
import { categoriesWithServices, filterServices, pickerServices } from "@/lib/services/serviceSearch";

const ids = (list: Array<{ id: string }>) => list.map((item) => item.id);

describe("procedure search in the doctor's booking form", () => {
  it("returns everything without a query or category", () => {
    expect(filterServices(defaultServices, "", "all")).toHaveLength(defaultServices.length);
  });

  it("finds a procedure in any language, also typed in another script", () => {
    const botox = defaultServices.find((service) => service.category === "botox")!;
    for (const query of [botox.name.hy.slice(0, 4), botox.name.ru.slice(0, 4), botox.name.en.toUpperCase()]) {
      expect(ids(filterServices(defaultServices, query, "all"))).toContain(botox.id);
    }
    expect(ids(filterServices(defaultServices, "botulinoterapia", "all"))).toContain(botox.id);
  });

  it("filters by category and combines it with the query", () => {
    const lips = filterServices(defaultServices, "", "lips");
    expect(lips.length).toBeGreaterThan(0);
    expect(lips.every((service) => service.category === "lips")).toBe(true);
    expect(filterServices(defaultServices, "zzzz", "lips")).toEqual([]);
    expect(categoriesWithServices(defaultServices, ["lips", "unknown", "botox"])).toEqual(["lips", "botox"]);
  });

  it("picker: nothing until a category is picked, chosen ones always first, search looks everywhere", () => {
    const lipsIds = ids(defaultServices.filter((service) => service.category === "lips"));
    const chosen = defaultServices.find((service) => service.category !== "lips")!;
    expect(pickerServices(defaultServices, "", "", [])).toEqual([]);
    expect(ids(pickerServices(defaultServices, "", "", [chosen.id]))).toEqual([chosen.id]);
    expect(ids(pickerServices(defaultServices, "", "lips", [chosen.id]))).toEqual([chosen.id, ...lipsIds]);
    expect(pickerServices(defaultServices, "", "all", [])).toHaveLength(defaultServices.length);
    expect(ids(pickerServices(defaultServices, "botulinoterapia", "lips", []))).toContain(
      defaultServices.find((service) => service.category === "botox")!.id
    );
  });
});
