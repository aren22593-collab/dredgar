import type { Language } from "@/data/translations";
import type { ClinicProfile, LocalizedText, Settings } from "@/types/domain";
import type { SmsTemplateVariables } from "@/types/sms";
import { defaultClinicProfile } from "@/lib/data/defaultData";
import { instagramHandleFromUrl } from "./clinicHandle";
import { bookingUrl, googleMapsUrl } from "@/lib/links/publicLinks";

/**
 * The clinic's name, the doctor's name, address and links, edited in
 * Settings. The site, the messages, the Telegram bots and the privacy policy
 * all read them from here; the only starting values are in defaultData.ts.
 */

const LANGUAGES: Language[] = ["hy", "ru", "en"];

const fillLocalized = (value: Partial<LocalizedText> | undefined, fallback: LocalizedText): LocalizedText => {
  const first = LANGUAGES.map((language) => value?.[language]?.trim()).find(Boolean);
  return Object.fromEntries(
    LANGUAGES.map((language) => [language, value?.[language]?.trim() || first || fallback[language]])
  ) as LocalizedText;
};

/** The full profile: stored values, the old single-language address, then defaults. */
export function resolveClinicProfile(
  settings: Pick<Settings, "clinic" | "address"> | undefined
): ClinicProfile {
  const stored = settings?.clinic;
  const legacyAddress = settings?.address?.trim();
  const addressFallback = legacyAddress
    ? { hy: legacyAddress, ru: legacyAddress, en: legacyAddress }
    : defaultClinicProfile.address;

  return {
    name: fillLocalized(stored?.name, defaultClinicProfile.name),
    doctorName: fillLocalized(stored?.doctorName, defaultClinicProfile.doctorName),
    specialization: fillLocalized(stored?.specialization, defaultClinicProfile.specialization),
    address: fillLocalized(stored?.address, addressFallback),
    facebookUrl: stored?.facebookUrl?.trim() ?? defaultClinicProfile.facebookUrl
  };
}

/** Clinic data in one language, for the site and messages. */
export function clinicInLanguage(
  settings: Pick<Settings, "clinic" | "address" | "phone" | "instagramUrl"> | undefined,
  language: Language
) {
  const profile = resolveClinicProfile(settings);
  return {
    name: profile.name[language],
    doctorName: profile.doctorName[language],
    specialization: profile.specialization[language],
    address: profile.address[language],
    phone: settings?.phone ?? "",
    instagramUrl: settings?.instagramUrl ?? "",
    instagramHandle: instagramHandleFromUrl(settings?.instagramUrl),
    facebookUrl: profile.facebookUrl
  };
}

/** {{clinicName}}, {{doctorName}}, {{clinicPhone}}, {{clinicAddress}}, {{mapsLink}}, {{bookingLink}} for message templates. */
export function clinicTemplateVariables(
  settings: Pick<Settings, "clinic" | "address" | "phone" | "instagramUrl"> | undefined,
  language: Language
): Pick<
  SmsTemplateVariables,
  "clinicName" | "doctorName" | "clinicPhone" | "clinicAddress" | "mapsLink" | "bookingLink"
> {
  const clinic = clinicInLanguage(settings, language);
  return {
    clinicName: clinic.name,
    doctorName: clinic.doctorName,
    clinicPhone: clinic.phone,
    clinicAddress: clinic.address,
    mapsLink: clinic.address.trim() ? googleMapsUrl(clinic.address) : "",
    bookingLink: bookingUrl()
  };
}
