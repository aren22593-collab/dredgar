import type { AppData } from "@/types/domain";
import { clinicInLanguage } from "@/lib/settings/clinicProfile";
import { CLINIC_MAPS_PLACE_URL, publicSiteUrl } from "@/lib/links/publicLinks";

/**
 * What search engines read about the site: its address, Google Search
 * Console's ownership tag, the pages for sitemap.xml, and the doctor's
 * details as schema.org data (so Google can tie the site to his name and
 * to his Google Maps page).
 */

/** The site's address; https://dredgar.am when PUBLIC_SITE_URL is not set. */
export const siteUrl = () => publicSiteUrl() || "https://dredgar.am";

/** Google Search Console (dredgargasparyan@gmail.com), property https://dredgar.am/. Keep it: removing it drops the verification. */
export const GOOGLE_SITE_VERIFICATION = "UTJxqzaQL3q8l4PaG5xoNf7mTyRtKSYz-fVPAOeAPmA";

/** The doctor's full name, so searches for it find the site (the profile only holds "Dr. Edgar"). */
export const DOCTOR_FULL_NAME = { hy: "Էդգար Գասպարյան", ru: "Эдгар Гаспарян", en: "Edgar Gasparyan" };

/** Public pages, for sitemap.xml. */
export const PUBLIC_PATHS = ["/", "/book", "/about", "/works", "/blog", "/privacy"] as const;

/** The search-result title and description (Armenian, with the other languages' key words). */
export function searchSnippet(data: Pick<AppData, "settings"> | undefined) {
  const clinic = clinicInLanguage(data?.settings, "hy");
  const name = clinic.name || "Dr. Edgar";
  const specialization = clinic.specialization || "Բժիշկ-Մաշկաբան-Կոսմետոլոգ";
  return {
    title: `${name} — ${specialization} Երևանում | Առցանց գրանցում`,
    description:
      `${name}՝ ${DOCTOR_FULL_NAME.hy}, ${specialization.toLowerCase()} Երևանում` +
      (clinic.address ? ` (${clinic.address})` : "") +
      "։ Ընտրեք ազատ օր և ժամ և գրանցվեք առցանց։ " +
      `${DOCTOR_FULL_NAME.ru}, косметолог, онлайн-запись.`
  };
}

/** schema.org data for the home page: the doctor and his practice. */
export function doctorStructuredData(data: Pick<AppData, "settings"> | undefined) {
  const hy = clinicInLanguage(data?.settings, "hy");
  const en = clinicInLanguage(data?.settings, "en");
  const url = siteUrl();
  const sameAs = [hy.instagramUrl, hy.facebookUrl, CLINIC_MAPS_PLACE_URL].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": `${url}/#doctor`,
    name: hy.name || "Dr. Edgar",
    alternateName: [DOCTOR_FULL_NAME.hy, DOCTOR_FULL_NAME.en, DOCTOR_FULL_NAME.ru],
    description: [hy.specialization, en.specialization].filter(Boolean).join(" / "),
    medicalSpecialty: "Dermatology",
    url,
    ...(hy.phone.trim() ? { telephone: hy.phone.trim() } : {}),
    hasMap: CLINIC_MAPS_PLACE_URL,
    address: {
      "@type": "PostalAddress",
      streetAddress: en.address.replace(/^\s*Yerevan\s*,\s*/i, "").trim() || "Sayat-Nova 33",
      addressLocality: "Yerevan",
      addressCountry: "AM"
    },
    potentialAction: {
      "@type": "ReserveAction",
      target: `${url}/book`
    },
    sameAs
  };
}
