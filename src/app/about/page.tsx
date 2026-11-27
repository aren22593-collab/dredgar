"use client";

import AboutDoctor from "@/components/AboutDoctor";
import SitePage from "@/components/SitePage";
import { translations } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { resolveAboutSection } from "@/lib/settings/aboutSection";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";

/** "About me": its own page (opened from the home page button); texts come from Settings. */
export default function AboutPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData } = usePublicSiteData();
  const t = translations[language];
  const section = resolveAboutSection(siteData.settings);

  return (
    <SitePage
      language={language}
      settings={siteData.settings}
      title={section.title[language].trim() || t.common.aboutMe}
      subtitle={siteData.settings.clinic.doctorName[language]}
      onLanguageChange={setLanguage}
    >
      <AboutDoctor language={language} settings={siteData.settings} showTitle={false} />
    </SitePage>
  );
}
