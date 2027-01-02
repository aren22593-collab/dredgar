"use client";

import type { Service } from "@/types/domain";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { useServiceCategories } from "@/lib/admin/useServiceCategories";
import { categoryName } from "@/lib/services/serviceCategories";

export const SERVICE_CATEGORY_COLORS = {
  consultation: {
    color: "gray",
    dotClass: "bg-slate-400",
    badgeClass: "border-slate-200 bg-slate-50 text-slate-700",
    cardClass: "border-l-slate-400"
  },
  fillers: {
    color: "rose",
    dotClass: "bg-rose-400",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
    cardClass: "border-l-rose-400"
  },
  lips: {
    color: "pink",
    dotClass: "bg-pink-400",
    badgeClass: "border-pink-200 bg-pink-50 text-pink-700",
    cardClass: "border-l-pink-400"
  },
  botox: {
    color: "sky",
    dotClass: "bg-sky-400",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    cardClass: "border-l-sky-400"
  },
  biorevitalization: {
    color: "violet",
    dotClass: "bg-violet-400",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-700",
    cardClass: "border-l-violet-400"
  },
  collagen: {
    color: "amber",
    dotClass: "bg-amber-400",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    cardClass: "border-l-amber-400"
  },
  ultraformer: {
    color: "yellow",
    dotClass: "bg-yellow-400",
    badgeClass: "border-yellow-200 bg-yellow-50 text-yellow-800",
    cardClass: "border-l-yellow-400"
  },
  mesotherapy: {
    color: "emerald",
    dotClass: "bg-emerald-400",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    cardClass: "border-l-emerald-400"
  },
  skincare: {
    color: "green",
    dotClass: "bg-green-400",
    badgeClass: "border-green-200 bg-green-50 text-green-700",
    cardClass: "border-l-green-400"
  },
  correction: {
    color: "indigo",
    dotClass: "bg-indigo-400",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
    cardClass: "border-l-indigo-400"
  },
  cocktails: {
    color: "cyan",
    dotClass: "bg-cyan-400",
    badgeClass: "border-cyan-200 bg-cyan-50 text-cyan-800",
    cardClass: "border-l-cyan-400"
  },
  // Lime since Jan 2027: orange is the colour of the doctor's personal events (#EA4501).
  contouring: {
    color: "lime",
    dotClass: "bg-lime-500",
    badgeClass: "border-lime-200 bg-lime-50 text-lime-800",
    cardClass: "border-l-lime-500"
  }
} as const;

export type ServiceCategoryKey = keyof typeof SERVICE_CATEGORY_COLORS;

// Colours for categories the doctor adds himself: the same id always gets the same colour.
const EXTRA_COLORS = [
  { color: "indigo", dotClass: "bg-indigo-400", badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700", cardClass: "border-l-indigo-400" },
  { color: "teal", dotClass: "bg-teal-400", badgeClass: "border-teal-200 bg-teal-50 text-teal-700", cardClass: "border-l-teal-400" },
  // Purple and blue instead of orange and red, which are too close to the personal events' #EA4501.
  { color: "purple", dotClass: "bg-purple-400", badgeClass: "border-purple-200 bg-purple-50 text-purple-700", cardClass: "border-l-purple-400" },
  { color: "fuchsia", dotClass: "bg-fuchsia-400", badgeClass: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700", cardClass: "border-l-fuchsia-400" },
  { color: "cyan", dotClass: "bg-cyan-400", badgeClass: "border-cyan-200 bg-cyan-50 text-cyan-800", cardClass: "border-l-cyan-400" },
  { color: "lime", dotClass: "bg-lime-500", badgeClass: "border-lime-200 bg-lime-50 text-lime-800", cardClass: "border-l-lime-500" },
  { color: "blue", dotClass: "bg-blue-400", badgeClass: "border-blue-200 bg-blue-50 text-blue-700", cardClass: "border-l-blue-400" },
  { color: "stone", dotClass: "bg-stone-400", badgeClass: "border-stone-200 bg-stone-50 text-stone-700", cardClass: "border-l-stone-400" }
] as const;

export const getCategoryMeta = (category?: string) => {
  if (!category) return SERVICE_CATEGORY_COLORS.consultation;
  const known = SERVICE_CATEGORY_COLORS[category as ServiceCategoryKey];
  if (known) return known;
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return EXTRA_COLORS[hash % EXTRA_COLORS.length];
};

export const getPrimaryService = (services: Service[]) => services[0] ?? null;

export default function ServiceCategoryBadge({ category }: { category?: string }) {
  const { language } = useLanguage();
  const categories = useServiceCategories();
  const meta = getCategoryMeta(category);

  return (
    <span
      className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {categoryName(categories, category || "consultation", language)}
    </span>
  );
}
