"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { defaultServiceCategories } from "@/lib/services/serviceCategories";
import type { ServiceCategory } from "@/types/domain";

// One list for every admin screen: fetched once, updated when the doctor saves it.
let cache: ServiceCategory[] | null = null;
let pending: Promise<ServiceCategory[]> | null = null;
const listeners = new Set<(categories: ServiceCategory[]) => void>();

const publish = (categories: ServiceCategory[]) => {
  cache = categories;
  listeners.forEach((listener) => listener(categories));
};

/** After Admin → Services saves the categories, every badge and filter shows the new names. */
export const setServiceCategories = publish;

/** The treatment categories with their names (the starting list until the doctor's own is loaded). */
export function useServiceCategories(): ServiceCategory[] {
  const [categories, setCategories] = useState<ServiceCategory[]>(() => cache ?? defaultServiceCategories());

  useEffect(() => {
    listeners.add(setCategories);
    if (!cache) {
      pending ??= adminFetch("/api/admin/service-categories")
        .then((response) => response.json())
        .then((data: { categories?: ServiceCategory[] }) =>
          Array.isArray(data?.categories) && data.categories.length ? data.categories : defaultServiceCategories()
        )
        .catch(() => defaultServiceCategories());
      void pending.then(publish);
    }
    return () => {
      listeners.delete(setCategories);
    };
  }, []);

  return categories;
}
