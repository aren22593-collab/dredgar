"use client";

import { useEffect, useState } from "react";
import { defaultServices } from "@/data/services";
import { defaultClinicProfile, defaultPortfolio, defaultSettings } from "@/lib/data/defaultData";
import type { PublicSiteData } from "@/types/domain";

export const fallbackSiteData: PublicSiteData = {
  services: defaultServices,
  workingHours: [],
  blockedTimes: [],
  portfolio: defaultPortfolio,
  settings: { ...defaultSettings, clinic: defaultClinicProfile, retentionYears: 5 }
};

/** The public site data (/api/site-data) for the separate pages; defaults until it loads. */
export function usePublicSiteData() {
  const [siteData, setSiteData] = useState<PublicSiteData>(fallbackSiteData);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/site-data")
      .then((response) => response.json())
      .then((data: PublicSiteData) => {
        if (active && data?.settings?.clinic) setSiteData(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { siteData, loaded };
}
