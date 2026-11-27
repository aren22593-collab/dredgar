import { translations, type Language } from "@/data/translations";
import type { AboutSection, LocalizedText, Settings } from "@/types/domain";

/**
 * The "About me" section of the site (title, texts and the short highlights).
 * The doctor edits all of it in Settings, in every language; until then the
 * starting texts from translations are shown.
 */

const LANGUAGES: Language[] = ["hy", "ru", "en"];

const localized = (pick: (language: Language) => string): LocalizedText => ({
  hy: pick("hy"),
  ru: pick("ru"),
  en: pick("en")
});

export function defaultAboutSection(): AboutSection {
  const about = (language: Language) => translations[language].about;
  const count = Math.max(...LANGUAGES.map((language) => about(language).stats.length));
  return {
    title: localized((language) => about(language).title),
    body: localized((language) => about(language).body),
    note: localized((language) => about(language).note),
    stats: Array.from({ length: count }, (_, index) =>
      localized((language) => about(language).stats[index] ?? "")
    )
  };
}

const cleanText = (value: Partial<LocalizedText> | undefined, fallback: LocalizedText): LocalizedText =>
  value ? localized((language) => (typeof value[language] === "string" ? value[language]! : "")) : fallback;

/** The saved section, or the starting texts when nothing was saved yet. */
export function resolveAboutSection(settings: Pick<Settings, "aboutSection"> | null | undefined): AboutSection {
  const defaults = defaultAboutSection();
  const saved = settings?.aboutSection;
  if (!saved) {
    return defaults;
  }
  return {
    title: cleanText(saved.title, defaults.title),
    body: cleanText(saved.body, defaults.body),
    note: cleanText(saved.note, defaults.note),
    stats: Array.isArray(saved.stats) ? saved.stats.map((stat) => cleanText(stat, localized(() => ""))) : defaults.stats
  };
}

/** The highlights shown in one language (empty ones are hidden). */
export const aboutStatsFor = (section: AboutSection, language: Language) =>
  section.stats.map((stat) => stat[language].trim()).filter(Boolean);
