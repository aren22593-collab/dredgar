"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import Image from "next/image";
import { type Language, translations } from "@/data/translations";
import type { PortfolioItem, ServiceCategory } from "@/types/domain";
import { categoriesInUse, categoryName, resolveServiceCategories } from "@/lib/services/serviceCategories";

type PortfolioProps = {
  language: Language;
  items: PortfolioItem[];
  /** The page header already shows the title (the separate Works page). */
  showHeading?: boolean;
  /** Category filters and a search (the Works page). */
  withFilters?: boolean;
  /** The doctor's treatment categories (names and order). */
  serviceCategories?: ServiceCategory[];
};

export default function Portfolio({
  language,
  items,
  showHeading = true,
  withFilters = false,
  serviceCategories
}: PortfolioProps) {
  const t = translations[language].portfolio;
  const allCategories = resolveServiceCategories(serviceCategories);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const allItems = useMemo(
    () => items.filter((item) => item.active).sort((a, b) => a.order - b.order),
    [items]
  );
  // Only the categories that have works, in the same order as the services.
  const categories = categoriesInUse(
    allCategories,
    allItems.map((item) => item.category).filter((value): value is string => Boolean(value))
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const portfolioItems = allItems.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      item.title.hy,
      item.title.ru,
      item.title.en,
      item.category ? categoryName(allCategories, item.category, language) : ""
    ]
      .join(" ")
      .toLocaleLowerCase();
    return haystack.includes(normalizedQuery);
  });
  const activeItem = activeIndex === null ? null : portfolioItems[activeIndex];

  return (
    <section id="portfolio" className={`section-shell scroll-mt-4 ${showHeading ? "pt-0" : "pt-8 lg:pt-12"}`}>
      {showHeading ? (
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-sage">{t.subtitle}</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">
            {t.title}
          </h2>
        </div>
      </div>
      ) : null}

      {withFilters ? (
        <div className="mb-6 grid gap-3" data-testid="works-filters">
          {/* The search is always there, full width; the categories scroll sideways under it. */}
          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-graphite/50" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(null);
              }}
              placeholder={t.search}
              aria-label={t.search}
              className="h-12 w-full rounded-full border border-champagne/70 bg-white pl-12 pr-4 text-base text-ink shadow-soft outline-none transition placeholder:text-graphite/45 focus:border-ink/40 focus:ring-2 focus:ring-ink/10"
              data-testid="works-search"
            />
          </label>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {(["all", ...categories] as string[]).map((key) => {
              const isActive = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCategory(key);
                    setActiveIndex(null);
                  }}
                  aria-pressed={isActive}
                  className={`h-10 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition ${
                    isActive
                      ? "border-ink bg-ink text-white shadow-soft"
                      : "border-champagne/70 bg-white/80 text-graphite hover:border-ink/30 hover:bg-white"
                  }`}
                  data-testid={`works-filter-${key}`}
                >
                  {categoryName(allCategories, key, language)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {withFilters && portfolioItems.length === 0 ? (
        <p className="rounded-2xl border border-champagne/60 bg-white/80 p-6 text-graphite/70" data-testid="works-empty">
          {t.nothingFound}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {portfolioItems.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIndex(index)}
            className="group relative aspect-square overflow-hidden rounded-2xl bg-champagne-glow text-left shadow-soft transition hover:-translate-y-1 hover:shadow-premium"
          >
            <Image
              src={item.imageUrl}
              alt={item.title[language]}
              fill
              unoptimized
              sizes="(min-width: 640px) 33vw, 50vw"
              className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/78 via-ink/14 to-transparent" />
            <span className="absolute bottom-3 left-3 right-3 text-sm font-semibold leading-5 text-white sm:text-base">
              {item.title[language]}
            </span>
          </button>
        ))}
      </div>

      {activeItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/82 px-4 py-8 backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-porcelain shadow-premium">
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/92 text-ink shadow-soft transition hover:scale-105"
              aria-label={t.close}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="relative aspect-[4/5] bg-champagne-glow">
              <Image
                src={activeItem.imageUrl}
                alt={activeItem.title[language]}
                fill
                unoptimized
                sizes="(min-width: 768px) 672px, 100vw"
                className="absolute inset-0 h-full w-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </div>
            <div className="p-5">
              <p className="text-lg font-semibold text-ink">
                {activeItem.title[language]}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
