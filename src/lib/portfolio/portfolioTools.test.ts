import { describe, expect, it } from "vitest";
import {
  emptyPortfolioFilters,
  filterPortfolio,
  hasActiveFilters,
  moveItem,
  moveToEdge,
  orphanedImageUrls
} from "@/lib/portfolio/portfolioTools";
import type { PortfolioItem } from "@/types/domain";

const item = (id: string, order: number, patch: Partial<PortfolioItem> = {}): PortfolioItem => ({
  id,
  imageUrl: `/media/portfolio/${id}.webp`,
  title: { hy: `Նկար ${id}`, ru: `Фото ${id}`, en: `Photo ${id}` },
  order,
  active: true,
  subject: "no_client",
  ...patch
});

const items = [
  item("a", 1, { category: "lips", serviceId: "lips-1", date: "2026-09-01" }),
  item("b", 2, { category: "botox", date: "2026-10-01", active: false }),
  item("c", 3, { subject: undefined }),
  item("d", 4, { category: "lips", date: "2026-10-20" })
];
const ids = (list: PortfolioItem[]) => list.map((entry) => entry.id);

describe("portfolio filters", () => {
  it("returns everything in order without filters", () => {
    expect(ids(filterPortfolio([...items].reverse(), emptyPortfolioFilters))).toEqual(["a", "b", "c", "d"]);
    expect(hasActiveFilters(emptyPortfolioFilters)).toBe(false);
  });

  it("filters by category, missing category, service and visibility", () => {
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, category: "lips" }))).toEqual(["a", "d"]);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, category: "none" }))).toEqual(["c"]);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, serviceId: "lips-1" }))).toEqual(["a"]);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, visibility: "hidden" }))).toEqual(["b"]);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, visibility: "active" }))).toEqual(["a", "c", "d"]);
  });

  it("filters by date range, search in any language and items needing attention", () => {
    const range = { ...emptyPortfolioFilters, dateFrom: "2026-09-15", dateTo: "2026-10-10" };
    expect(ids(filterPortfolio(items, range))).toEqual(["b"]);
    expect(hasActiveFilters(range)).toBe(true);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, search: "фото d" }))).toEqual(["d"]);
    expect(ids(filterPortfolio(items, { ...emptyPortfolioFilters, needsAttention: true }))).toEqual(["c"]);
  });
});

describe("portfolio reordering", () => {
  it("moves an item to the target's place and renumbers 1..n", () => {
    const moved = moveItem(items, "d", "a");
    expect(ids(moved)).toEqual(["d", "a", "b", "c"]);
    expect(moved.map((entry) => entry.order)).toEqual([1, 2, 3, 4]);
    expect(ids(moveItem(items, "a", "c"))).toEqual(["b", "c", "a", "d"]);
  });

  it("keeps the list when ids are unknown and moves to the edges", () => {
    expect(ids(moveItem(items, "x", "a"))).toEqual(["a", "b", "c", "d"]);
    expect(ids(moveToEdge(items, "c", "start"))).toEqual(["c", "a", "b", "d"]);
    expect(ids(moveToEdge(items, "a", "end"))).toEqual(["b", "c", "d", "a"]);
  });
});

describe("orphaned portfolio images", () => {
  it("lists only uploaded files no remaining item uses", () => {
    const before = [...items, item("e", 5, { imageUrl: "/images/doctor.jpg" })];
    const after = [items[0], { ...items[1], imageUrl: "/media/portfolio/new.webp" }, items[3]];
    expect(orphanedImageUrls(before, after).sort()).toEqual([
      "/media/portfolio/b.webp",
      "/media/portfolio/c.webp"
    ]);
  });
});
