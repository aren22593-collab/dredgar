"use client";

import Portfolio from "@/components/Portfolio";
import SitePage from "@/components/SitePage";
import { translations } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";

/** "Works": the portfolio on its own page (opened from the home page button). */
export default function WorksPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData, loaded } = usePublicSiteData();
  const t = translations[language].portfolio;

  return (
    <SitePage
      language={language}
      settings={siteData.settings}
      title={t.title}
      subtitle={t.subtitle}
      onLanguageChange={setLanguage}
    >
      {loaded ? <Portfolio language={language} items={siteData.portfolio} showHeading={false} withFilters serviceCategories={siteData.settings.serviceCategories} /> : <div className="min-h-[40vh]" />}
    </SitePage>
  );
}
