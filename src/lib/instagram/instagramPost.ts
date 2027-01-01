import type { Language } from "@/data/translations";
import type { LocalizedText } from "@/types/domain";

/** Turning an Instagram post into a blog draft: pure text and list logic. */

export type InstagramMediaItem = {
  id: string;
  media_type?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" | string;
  media_url?: string;
  thumbnail_url?: string;
};

export type InstagramPost = InstagramMediaItem & {
  caption?: string;
  permalink?: string;
  timestamp?: string;
  children?: { data?: InstagramMediaItem[] };
};

/** The language a caption is mostly written in: Armenian, Cyrillic or Latin letters. */
export function captionLanguage(caption: string): Language {
  const text = caption.replace(/[#@]\S+|https?:\/\/\S+/g, " ");
  const count = (pattern: RegExp) => (text.match(pattern) ?? []).length;
  const armenian = count(/[\u0531-\u0587]/g);
  const cyrillic = count(/[\u0400-\u04FF]/g);
  const latin = count(/[A-Za-z]/g);
  if (!armenian && !cyrillic && !latin) return "hy";
  if (armenian >= cyrillic && armenian >= latin) return "hy";
  return cyrillic >= latin ? "ru" : "en";
}

const MAX_TITLE = 120;

/** Instagram posts have no title: the first line becomes it, the rest is the text. Lines of hashtags only are left out. */
export function captionToTexts(caption: string, date: string): { title: LocalizedText; body: LocalizedText } {
  const empty = (): LocalizedText => ({ hy: "", ru: "", en: "" });
  const title = empty();
  const body = empty();
  const language = captionLanguage(caption);
  const lines = caption
    .replace(/\r/g, "")
    .split("\n")
    .filter((line) => !/^\s*(#\S+\s*)+$/.test(line));
  const first = lines.findIndex((line) => /[\p{L}\p{N}]/u.test(line));
  if (first === -1) {
    title[language] = `Instagram, ${date.split("-").reverse().join(".")}`;
    return { title, body };
  }
  const heading = lines[first].trim();
  const rest = lines.slice(first + 1).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (heading.length <= MAX_TITLE) {
    title[language] = heading;
    body[language] = rest;
  } else {
    // A long first line: the title is its beginning, the text keeps it whole.
    const cut = heading.slice(0, MAX_TITLE);
    const sentence = /^.{20,}?[.!?։:](?=\s)/u.exec(cut)?.[0];
    const space = cut.lastIndexOf(" ");
    title[language] = sentence ?? `${cut.slice(0, space > 40 ? space : MAX_TITLE).trimEnd()}…`;
    body[language] = [heading, rest].filter(Boolean).join("\n");
  }
  body[language] = body[language].slice(0, 20000);
  return { title, body };
}

/** The photos and videos of a post in order (an album has several). */
export function postItems(post: InstagramPost): InstagramMediaItem[] {
  return post.media_type === "CAROUSEL_ALBUM" && post.children?.data?.length ? post.children.data : [post];
}

/** Files are only fetched from Instagram's own servers. */
export function isInstagramFileUrl(value: string | undefined): value is string {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && /(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname);
  } catch {
    return false;
  }
}
