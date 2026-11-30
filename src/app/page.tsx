"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Hero from "@/components/Hero";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { useDocumentTitle } from "@/lib/site/useDocumentTitle";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";

/**
 * The home page is only the first screen: the doctor, "Book" (its own page,
 * /book) and the buttons to About me, Works, Blog, Instagram and a call.
 */
export default function HomePage() {
  // Remembered per browser; Armenian by default.
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData } = usePublicSiteData();
  const router = useRouter();

  const clinicProfile = siteData.settings.clinic;
  useDocumentTitle(clinicProfile ? `${clinicProfile.name[language]} — ${clinicProfile.specialization[language]}` : "");

  // Old links to the booking part of this page (/#services, /#booking) open the booking page.
  useEffect(() => {
    if (window.location.hash === "#services" || window.location.hash === "#booking") {
      router.replace("/book");
    }
  }, [router]);

  return (
    <main className="relative overflow-x-clip">
      <Hero
        language={language}
        settings={siteData.settings}
        onBookClick={() => router.push("/book")}
        onLanguageChange={setLanguage}
      />
    </main>
  );
}
