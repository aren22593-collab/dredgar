"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/data/translations";
import type { PublicSettings } from "@/types/domain";

/** The public part of Settings (clinic name, address, phone, links); null until loaded. */
export function useSiteSettings() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/site-data")
      .then((response) => response.json())
      .then((data) => {
        if (active && data?.settings?.clinic?.name) {
          setSettings(data.settings);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return settings;
}

export const useClinicProfile = () => useSiteSettings()?.clinic ?? null;

/** The clinic's name in the given language (empty until loaded). */
export const useClinicName = (language: Language) => useClinicProfile()?.name[language] ?? "";
