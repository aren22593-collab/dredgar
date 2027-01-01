import { randomUUID } from "node:crypto";
import { saveBlogVideo } from "@/lib/blog/blogVideoStorage";
import { savePortfolioImageFile } from "@/lib/portfolio/portfolioImageStorage";
import { appRepository } from "@/lib/repositories/appRepository";
import { utcToClinic } from "@/lib/time/clinicTime";
import type { BlogMedia, BlogPost } from "@/types/domain";
import { captionToTexts, isInstagramFileUrl, postItems, type InstagramMediaItem, type InstagramPost } from "./instagramPost";
import { readInstagramConnection, updateInstagramConnection } from "./instagramStore";

/**
 * The doctor's Instagram -> the blog. A new post (photo, album, video, reel)
 * comes as a hidden draft with its files copied to our server; the doctor
 * looks at it and publishes it. Nothing is ever written to Instagram.
 */

const API = "https://graph.instagram.com";
const DAY_MS = 24 * 60 * 60 * 1000;
/** The key lives 60 days; renewed weekly, so a few failed tries do not matter. */
const REFRESH_AFTER_MS = 7 * DAY_MS;

class InstagramError extends Error {}

/** The address holds the key, so it is never logged or put into an error. */
async function call<T>(path: string, token: string, params: Record<string, string>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}?${new URLSearchParams({ ...params, access_token: token })}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000)
    });
  } catch {
    throw new InstagramError("Instagram unavailable");
  }
  if (!response.ok) {
    // 190 = the key is wrong, expired or was taken back.
    const body = (await response.json().catch(() => null)) as { error?: { code?: number } } | null;
    throw new InstagramError(
      body?.error?.code === 190 || response.status === 401 ? "Instagram key rejected" : "Instagram unavailable"
    );
  }
  return (await response.json()) as T;
}

/** Checks the key and remembers the connection. */
export async function connectInstagram(token: string, now = new Date()) {
  const me = await call<{ username?: string }>("/me", token, { fields: "user_id,username" });
  const at = now.toISOString();
  await updateInstagramConnection((current) => ({
    token,
    username: me.username ?? "",
    // A new key for the same account continues where it stopped.
    connectedAt: current && current.username === me.username ? current.connectedAt : at,
    refreshedAt: at,
    importedIds: current?.importedIds ?? []
  }));
}

async function download(url: string, timeoutMs: number) {
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok || !response.body) throw new InstagramError("Instagram unavailable");
  return response;
}

async function saveImage(url: string | undefined): Promise<string | undefined> {
  if (!isInstagramFileUrl(url)) return undefined;
  try {
    const buffer = await (await download(url, 60_000)).arrayBuffer();
    // Saved as the usual blog photo: WebP, at most 1600 px.
    return (await savePortfolioImageFile(new File([buffer], "instagram.jpg", { type: "image/jpeg" }))).url;
  } catch {
    return undefined;
  }
}

async function saveVideo(url: string | undefined): Promise<string | undefined> {
  if (!isInstagramFileUrl(url)) return undefined;
  try {
    const response = await download(url, 5 * 60_000);
    return (await saveBlogVideo(response.body, "video/mp4", Number(response.headers.get("content-length") ?? 0))).url;
  } catch {
    return undefined;
  }
}

const mediaBlock = (kind: "image" | "video", src: string): BlogMedia => ({
  id: `m_${randomUUID().slice(0, 12)}`,
  kind,
  src,
  caption: { hy: "", ru: "", en: "" }
});

/** One post as a hidden draft, or null when none of its files could be copied (tried again later). */
async function draftFrom(post: InstagramPost, now: Date): Promise<BlogPost | null> {
  const made = post.timestamp ? new Date(post.timestamp) : now;
  const date = utcToClinic(Number.isNaN(made.getTime()) ? now : made).date;
  let cover: string | undefined;
  const media: BlogMedia[] = [];

  const add = async (item: InstagramMediaItem) => {
    if (item.media_type === "VIDEO") {
      const picture = await saveImage(item.thumbnail_url);
      // Instagram gives no file for some reels (licensed music): their picture stays.
      const video = await saveVideo(item.media_url);
      if (video) media.push(mediaBlock("video", video));
      if (!cover) cover = picture;
      else if (!video && picture) media.push(mediaBlock("image", picture));
      return;
    }
    const picture = await saveImage(item.media_url);
    if (!picture) return;
    if (!cover) cover = picture;
    else media.push(mediaBlock("image", picture));
  };
  for (const item of postItems(post)) await add(item);
  if (!cover && media.length === 0) return null;

  const at = now.toISOString();
  return {
    id: `post_${randomUUID()}`,
    ...captionToTexts(post.caption ?? "", date),
    imageUrl: cover,
    media: media.slice(0, 30),
    published: false,
    instagramId: post.id,
    instagramUrl: post.permalink,
    date,
    createdAt: at,
    updatedAt: at
  };
}

export type InstagramSyncResult = { status: "not_connected" | "ok"; added: number };

/** Brings the new posts; `latest` also brings that many of the last ones, made before connecting. */
export async function syncInstagram(options: { latest?: number; now?: Date } = {}): Promise<InstagramSyncResult> {
  const now = options.now ?? new Date();
  const connection = await readInstagramConnection();
  if (!connection) return { status: "not_connected", added: 0 };

  try {
    const { data = [] } = await call<{ data?: InstagramPost[] }>("/me/media", connection.token, {
      fields:
        "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}",
      limit: "25"
    });
    const known = new Set(connection.importedIds);
    const wanted = data
      .filter(
        (post, index) =>
          index < (options.latest ?? 0) || new Date(post.timestamp ?? 0).getTime() >= new Date(connection.connectedAt).getTime()
      )
      .filter((post) => !known.has(post.id))
      .reverse();

    let added = 0;
    for (const post of wanted) {
      const draft = await draftFrom(post, now);
      if (!draft) continue;
      let saved = false;
      await appRepository.updateData((current) => {
        const posts = current.blogPosts ?? [];
        // Another pass may have brought it meanwhile.
        saved = !posts.some((item) => item.instagramId === post.id);
        return saved ? { ...current, blogPosts: [...posts, draft] } : current;
      });
      await updateInstagramConnection(
        (current) => current && { ...current, importedIds: [...new Set([...current.importedIds, post.id])] }
      );
      if (saved) added += 1;
    }
    await updateInstagramConnection(
      (current) => current && { ...current, lastSyncAt: now.toISOString(), lastError: undefined }
    );
    return { status: "ok", added };
  } catch (error) {
    const message = error instanceof InstagramError ? error.message : "Instagram unavailable";
    await updateInstagramConnection((current) => current && { ...current, lastError: message });
    throw error;
  }
}

/** Renews the key before its 60 days end. */
async function refreshKey(now: Date) {
  const connection = await readInstagramConnection();
  if (!connection) return;
  const since = (value: string | undefined) => now.getTime() - new Date(value ?? 0).getTime();
  if (since(connection.refreshedAt) < REFRESH_AFTER_MS || since(connection.refreshTriedAt) < DAY_MS) return;
  const at = now.toISOString();
  await updateInstagramConnection((current) => current && { ...current, refreshTriedAt: at });
  const { access_token: token } = await call<{ access_token?: string }>("/refresh_access_token", connection.token, {
    grant_type: "ig_refresh_token"
  });
  if (!token) return;
  await updateInstagramConnection((current) =>
    // The doctor may have connected another key meanwhile.
    current && current.token === connection.token ? { ...current, token, refreshedAt: at } : null
  );
}

let lastRunAt = 0;

export async function syncInstagramThrottled(now = new Date(), intervalMs = 5 * 60 * 1000) {
  if (now.getTime() - lastRunAt < intervalMs) return "skipped";
  lastRunAt = now.getTime();
  await refreshKey(now).catch(() => console.warn("[instagram] key not renewed, trying again tomorrow"));
  return syncInstagram({ now });
}
