import { searchSkeleton } from "@/lib/clients/clientSearch";
import type { Service } from "@/types/domain";

/**
 * Procedure picker in the doctor's booking form: search in every language
 * (also across scripts: "botoks" or "ботокс" finds "Բոտոքս") and filter by
 * category. Order is kept as in the services list.
 */
export function filterServices(services: Service[], query: string, category: string) {
  const needle = query.trim().toLocaleLowerCase();
  const skeleton = searchSkeleton(query);

  return services.filter((service) => {
    if (category && category !== "all" && service.category !== category) {
      return false;
    }
    if (!needle) {
      return true;
    }
    const names = Object.values(service.name);
    return names.some(
      (name) =>
        name.toLocaleLowerCase().includes(needle) || (skeleton.length >= 2 && searchSkeleton(name).includes(skeleton))
    );
  });
}

/** Categories that have at least one of the given services, in the given order. */
export const categoriesWithServices = (services: Service[], order: readonly string[]) =>
  order.filter((category) => services.some((service) => service.category === category));

/**
 * What a procedure picker lists: nothing until a category is picked ("" = none
 * yet) — then that category ("all" = every one); a search looks in every
 * category. Procedures already chosen always stay in the list, first.
 */
export function pickerServices(services: Service[], query: string, category: string, chosenIds: readonly string[]) {
  const chosen = services.filter((service) => chosenIds.includes(service.id));
  const found = query.trim()
    ? filterServices(services, query, "all")
    : category
      ? filterServices(services, "", category)
      : [];
  return [...chosen, ...found.filter((service) => !chosenIds.includes(service.id))];
}
