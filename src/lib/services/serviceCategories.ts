import { categoryKeys, type CategoryKey, type Language, translations } from "@/data/translations";
import type { LocalizedText, ServiceCategory } from "@/types/domain";

/** The categories the site started with; the doctor can rename them and add more in Admin → Services. */
export const DEFAULT_SERVICE_CATEGORY_IDS = categoryKeys.filter(
  (key): key is Exclude<CategoryKey, "all"> => key !== "all"
);

const defaultName = (id: string): LocalizedText | null =>
  (DEFAULT_SERVICE_CATEGORY_IDS as readonly string[]).includes(id)
    ? {
        hy: translations.hy.services.categories[id as CategoryKey],
        ru: translations.ru.services.categories[id as CategoryKey],
        en: translations.en.services.categories[id as CategoryKey]
      }
    : null;

export const defaultServiceCategories = (): ServiceCategory[] =>
  DEFAULT_SERVICE_CATEGORY_IDS.map((id) => ({ id, name: defaultName(id)! }));

/** The doctor's list (Settings.serviceCategories), or the starting list until he saves one. */
export const resolveServiceCategories = (stored?: ServiceCategory[] | null): ServiceCategory[] =>
  stored && stored.length ? stored : defaultServiceCategories();

/** A category's name in a language; falls back to another language, the starting name, then the id. */
export function categoryName(categories: ServiceCategory[], id: string | undefined, language: Language): string {
  if (!id) return "";
  const name = categories.find((category) => category.id === id)?.name ?? defaultName(id);
  if (!name) return id;
  return name[language] || name.hy || name.ru || name.en || id;
}

/** A name typed in one language only is used for the others too. */
export const fillLocalizedText = (name: LocalizedText): LocalizedText => {
  const first = name.hy.trim() || name.ru.trim() || name.en.trim();
  return { hy: name.hy.trim() || first, ru: name.ru.trim() || first, en: name.en.trim() || first };
};

/** An id for a new category ("cat-" + a short random part). */
export const newCategoryId = () => `cat-${Math.random().toString(36).slice(2, 8)}`;

/** Categories (in the doctor's order) that have at least one of these services. */
export const categoriesInUse = (categories: ServiceCategory[], usedIds: Iterable<string>) => {
  const used = new Set(usedIds);
  const known = categories.filter((category) => used.has(category.id));
  // A service may point at a category that is not in the list (e.g. imported data): still offer it.
  const extra = [...used].filter((id) => !categories.some((category) => category.id === id));
  return [...known.map((category) => category.id), ...extra];
};
