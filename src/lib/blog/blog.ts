import type { Language } from "@/data/translations";
import type { BlogPost, LocalizedText } from "@/types/domain";

/**
 * The doctor's blog: posts written in the admin, shown on /blog. A post may
 * be written in one language only; the site then shows it in that language.
 */

const FALLBACK_ORDER: Language[] = ["hy", "ru", "en"];

/** The text in the visitor's language, else the first language that has it. */
export function textIn(value: LocalizedText, language: Language): string {
  const own = value[language]?.trim();
  if (own) return own;
  for (const other of FALLBACK_ORDER) {
    const text = value[other]?.trim();
    if (text) return text;
  }
  return "";
}

/** Published posts, newest first. */
export function publishedPosts(posts: BlogPost[] | undefined): BlogPost[] {
  return [...(posts ?? [])]
    .filter((post) => post.published && (textIn(post.title, "hy") || textIn(post.body, "hy")))
    .sort((a, b) => `${b.date} ${b.createdAt}`.localeCompare(`${a.date} ${a.createdAt}`));
}

/** The first lines of the text for the list (whole words, about `max` characters). */
export function excerpt(text: string, max = 180): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
