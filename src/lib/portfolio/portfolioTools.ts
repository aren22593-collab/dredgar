import type { PortfolioItem } from "@/types/domain";

/**
 * Pure helpers for the admin portfolio page: filters, reordering and the
 * cleanup of uploaded files that no item uses any more.
 */

export type PortfolioFilters = {
  search: string;
  /** "" = all, "none" = without a category, otherwise a category key. */
  category: string;
  /** "" = all, otherwise a service id. */
  serviceId: string;
  visibility: "all" | "active" | "hidden";
  /** YYYY-MM-DD bounds, inclusive; "" = open. Items without a date pass only open bounds. */
  dateFrom: string;
  dateTo: string;
  /** Only items the doctor still has to look at (no subject chosen). */
  needsAttention: boolean;
};

export const emptyPortfolioFilters: PortfolioFilters = {
  search: "",
  category: "",
  serviceId: "",
  visibility: "all",
  dateFrom: "",
  dateTo: "",
  needsAttention: false
};

export const hasActiveFilters = (filters: PortfolioFilters) =>
  Object.entries(filters).some(
    ([key, value]) => value !== emptyPortfolioFilters[key as keyof PortfolioFilters]
  );

export const sortByOrder = (items: PortfolioItem[]) =>
  [...items].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

export function filterPortfolio(items: PortfolioItem[], filters: PortfolioFilters) {
  const needle = filters.search.trim().toLocaleLowerCase();

  return sortByOrder(items).filter((item) => {
    if (needle && !Object.values(item.title).some((text) => text.toLocaleLowerCase().includes(needle))) {
      return false;
    }
    if (filters.category === "none" ? Boolean(item.category) : filters.category && item.category !== filters.category) {
      return false;
    }
    if (filters.serviceId && item.serviceId !== filters.serviceId) {
      return false;
    }
    if (filters.visibility === "active" && !item.active) {
      return false;
    }
    if (filters.visibility === "hidden" && item.active) {
      return false;
    }
    if (filters.dateFrom && (!item.date || item.date < filters.dateFrom)) {
      return false;
    }
    if (filters.dateTo && (!item.date || item.date > filters.dateTo)) {
      return false;
    }
    if (filters.needsAttention && item.subject) {
      return false;
    }
    return true;
  });
}

/** Orders become 1..n in the current order (no gaps, no ties). */
export const renumber = (items: PortfolioItem[]) =>
  items.map((item, index) => ({ ...item, order: index + 1 }));

/**
 * Moves `itemId` to where `targetId` is now (drag and drop, or the arrows,
 * with the neighbour in the visible list as the target). Works on the full
 * list, so items hidden by a filter keep their places.
 */
export function moveItem(items: PortfolioItem[], itemId: string, targetId: string) {
  const ordered = sortByOrder(items);
  const from = ordered.findIndex((item) => item.id === itemId);
  const to = ordered.findIndex((item) => item.id === targetId);
  if (from < 0 || to < 0 || from === to) {
    return renumber(ordered);
  }
  const [moved] = ordered.splice(from, 1);
  ordered.splice(to, 0, moved);
  return renumber(ordered);
}

/** Moves the item to the very start or end of the whole list. */
export function moveToEdge(items: PortfolioItem[], itemId: string, edge: "start" | "end") {
  const ordered = sortByOrder(items);
  const index = ordered.findIndex((item) => item.id === itemId);
  if (index < 0) {
    return renumber(ordered);
  }
  const [moved] = ordered.splice(index, 1);
  if (edge === "start") {
    ordered.unshift(moved);
  } else {
    ordered.push(moved);
  }
  return renumber(ordered);
}

/** Uploaded images (under /media or /uploads) that were used before and are not used now. */
export function orphanedImageUrls(before: PortfolioItem[], after: PortfolioItem[]) {
  const stillUsed = new Set(after.map((item) => item.imageUrl));
  return [...new Set(before.map((item) => item.imageUrl))].filter(
    (url) => !stillUsed.has(url) && /^\/(media|uploads)\/portfolio\//.test(url)
  );
}
