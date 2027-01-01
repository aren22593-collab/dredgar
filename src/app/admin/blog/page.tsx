"use client";

import { type ChangeEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Eye, EyeOff, Film, ImagePlus, Pencil, Plus, Trash2, X, Youtube } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import InstagramBlogCard from "@/components/admin/InstagramBlogCard";
import { languageOptions, type Language } from "@/data/translations";
import { adminFetch } from "@/lib/admin/adminFetch";
import { textIn, youtubeId } from "@/lib/blog/blog";
import { translateApiError } from "@/lib/i18n/apiError";
import { formatDate } from "@/lib/i18n/formatDate";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { clinicToday } from "@/lib/time/clinicTime";
import type { BlogMedia, BlogPost, LocalizedText } from "@/types/domain";

/**
 * The doctor's blog: write, edit, hide and delete posts. Every post can have a
 * photo and texts in Armenian, Russian and English (one language is enough;
 * the site then shows that one). Published posts appear on /blog.
 */

const labels: Record<
  Language,
  {
    title: string;
    subtitle: string;
    newPost: string;
    empty: string;
    edit: string;
    remove: string;
    removeConfirm: string;
    published: string;
    draft: string;
    publish: string;
    hide: string;
    postTitle: string;
    postBody: string;
    date: string;
    photo: string;
    addPhoto: string;
    removePhoto: string;
    publishedCheckbox: string;
    save: string;
    cancel: string;
    saved: string;
    titleRequired: string;
    language: string;
    oneLanguageHint: string;
    openSite: string;
    photo2: string;
    media: string;
    mediaHint: string;
    addMediaPhoto: string;
    addVideo: string;
    addYoutube: string;
    youtubePrompt: string;
    youtubeInvalid: string;
    caption: string;
    uploading: string;
    videoTooLarge: string;
    up: string;
    down: string;
  }
> = {
  hy: {
    title: "Բլոգ",
    subtitle: "Գրեք գրառումներ կայքի «Բլոգ» էջի համար։ Կարող եք ավելացնել նկար, թաքցնել, փոխել կամ ջնջել։",
    newPost: "Նոր գրառում",
    empty: "Գրառումներ դեռ չկան։ Սեղմեք «Նոր գրառում»։",
    edit: "Փոխել",
    remove: "Ջնջել",
    removeConfirm: "Ջնջե՞լ այս գրառումը։ Այն այլևս չի վերականգնվի։",
    published: "Հրապարակված է",
    draft: "Թաքցված է",
    publish: "Հրապարակել",
    hide: "Թաքցնել",
    postTitle: "Վերնագիր",
    postBody: "Տեքստ",
    date: "Ամսաթիվ",
    photo: "Նկար",
    addPhoto: "Ավելացնել նկար",
    removePhoto: "Հեռացնել նկարը",
    publishedCheckbox: "Ցույց տալ կայքում",
    save: "Պահպանել",
    cancel: "Չեղարկել",
    saved: "Պահպանված է",
    titleRequired: "Գրեք վերնագիրը գոնե մեկ լեզվով։",
    language: "Լեզու",
    oneLanguageHint: "Բավական է գրել մեկ լեզվով. մյուս լեզուներով կայքը ցույց կտա այդ տեքստը։",
    openSite: "Բացել բլոգը կայքում",
    photo2: "Գլխավոր նկար (ցուցակում)",
    media: "Նկարներ և տեսանյութեր",
    mediaHint: "Տեքստից ներքև։ Ամեն նկարի կամ տեսանյութի տակ կարող եք գրել բացատրություն։",
    addMediaPhoto: "Նկար",
    addVideo: "Տեսանյութ",
    addYoutube: "YouTube հղում",
    youtubePrompt: "Տեղադրեք YouTube տեսանյութի հղումը",
    youtubeInvalid: "Սա YouTube տեսանյութի հղում չէ։",
    caption: "Տեքստ նկարի / տեսանյութի տակ",
    uploading: "Վերբեռնվում է…",
    videoTooLarge: "Տեսանյութը մեծ է (առավելագույնը 200 ՄԲ)։ Մեծ տեսանյութերի համար օգտագործեք YouTube հղում։",
    up: "Վերև",
    down: "Ներքև"
  },
  ru: {
    title: "Блог",
    subtitle: "Пишите записи для страницы «Блог» на сайте. Можно добавить фото, скрыть, изменить или удалить.",
    newPost: "Новая запись",
    empty: "Записей пока нет. Нажмите «Новая запись».",
    edit: "Изменить",
    remove: "Удалить",
    removeConfirm: "Удалить эту запись? Восстановить её будет нельзя.",
    published: "Опубликовано",
    draft: "Скрыто",
    publish: "Опубликовать",
    hide: "Скрыть",
    postTitle: "Заголовок",
    postBody: "Текст",
    date: "Дата",
    photo: "Фото",
    addPhoto: "Добавить фото",
    removePhoto: "Убрать фото",
    publishedCheckbox: "Показывать на сайте",
    save: "Сохранить",
    cancel: "Отмена",
    saved: "Сохранено",
    titleRequired: "Напишите заголовок хотя бы на одном языке.",
    language: "Язык",
    oneLanguageHint: "Достаточно одного языка: на других языках сайт покажет этот текст.",
    openSite: "Открыть блог на сайте",
    photo2: "Главное фото (в списке)",
    media: "Фото и видео",
    mediaHint: "Под текстом. Под каждым фото или видео можно написать подпись.",
    addMediaPhoto: "Фото",
    addVideo: "Видео",
    addYoutube: "Ссылка YouTube",
    youtubePrompt: "Вставьте ссылку на видео YouTube",
    youtubeInvalid: "Это не ссылка на видео YouTube.",
    caption: "Текст под фото / видео",
    uploading: "Загружается…",
    videoTooLarge: "Видео слишком большое (максимум 200 МБ). Для больших видео используйте ссылку YouTube.",
    up: "Выше",
    down: "Ниже"
  },
  en: {
    title: "Blog",
    subtitle: "Write posts for the site's Blog page. Add a photo, hide, edit or delete them.",
    newPost: "New post",
    empty: "No posts yet. Press \"New post\".",
    edit: "Edit",
    remove: "Delete",
    removeConfirm: "Delete this post? It cannot be restored.",
    published: "Published",
    draft: "Hidden",
    publish: "Publish",
    hide: "Hide",
    postTitle: "Title",
    postBody: "Text",
    date: "Date",
    photo: "Photo",
    addPhoto: "Add a photo",
    removePhoto: "Remove the photo",
    publishedCheckbox: "Show on the site",
    save: "Save",
    cancel: "Cancel",
    saved: "Saved",
    titleRequired: "Write the title in at least one language.",
    language: "Language",
    oneLanguageHint: "One language is enough: in the others the site shows that text.",
    openSite: "Open the blog on the site",
    photo2: "Main photo (in the list)",
    media: "Photos and videos",
    mediaHint: "Below the text. You can write a caption under each photo or video.",
    addMediaPhoto: "Photo",
    addVideo: "Video",
    addYoutube: "YouTube link",
    youtubePrompt: "Paste the YouTube video link",
    youtubeInvalid: "This is not a YouTube video link.",
    caption: "Text under the photo / video",
    uploading: "Uploading…",
    videoTooLarge: "The video is too large (200 MB at most). Use a YouTube link for large videos.",
    up: "Up",
    down: "Down"
  }
};

type Draft = {
  id?: string;
  title: LocalizedText;
  body: LocalizedText;
  imageUrl: string;
  media: BlogMedia[];
  published: boolean;
  date: string;
};

const emptyText = (): LocalizedText => ({ hy: "", ru: "", en: "" });

const newDraft = (): Draft => ({
  title: emptyText(),
  body: emptyText(),
  imageUrl: "",
  media: [],
  published: true,
  date: clinicToday()
});

const draftOf = (post: BlogPost): Draft => ({
  id: post.id,
  title: { ...emptyText(), ...post.title },
  body: { ...emptyText(), ...post.body },
  imageUrl: post.imageUrl ?? "",
  media: (post.media ?? []).map((item) => ({ ...item, caption: { ...emptyText(), ...item.caption } })),
  published: post.published,
  date: post.date
});

const toInput = (draft: Draft) => ({
  title: draft.title,
  body: draft.body,
  imageUrl: draft.imageUrl,
  media: draft.media,
  published: draft.published,
  date: draft.date
});

export default function AdminBlogPage() {
  const { language: adminLanguage, t } = useLanguage();
  const l = labels[adminLanguage];
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editLanguage, setEditLanguage] = useState<Language>(adminLanguage);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await adminFetch("/api/admin/blog");
      const data = await response.json();
      if (!response.ok) throw new Error(translateApiError(data, t));
      setPosts(Array.isArray(data.posts) ? data.posts : []);
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : t.clients.somethingWentWrong });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const send = async (url: string, method: "POST" | "PUT" | "DELETE", body?: object) => {
    const response = await adminFetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) throw new Error(translateApiError(data, t));
    return data;
  };

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await load();
      if (success) setNotice({ type: "success", text: success });
      return true;
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : t.clients.somethingWentWrong });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    if (!draft.title.hy.trim() && !draft.title.ru.trim() && !draft.title.en.trim()) {
      setNotice({ type: "error", text: l.titleRequired });
      return;
    }
    const ok = await run(
      () =>
        draft.id
          ? send(`/api/admin/blog/${draft.id}`, "PUT", toInput(draft))
          : send("/api/admin/blog", "POST", toInput(draft)),
      l.saved
    );
    if (ok) setDraft(null);
  };

  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !draft) return;
    setBusy(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await adminFetch("/api/admin/portfolio/upload", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok || data.success !== true || typeof data.imageUrl !== "string") {
        throw new Error(translateApiError(data, t));
      }
      setDraft((current) => (current ? { ...current, imageUrl: data.imageUrl } : current));
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : t.clients.somethingWentWrong });
    } finally {
      setBusy(false);
    }
  };

  const mediaId = () => `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const addMedia = (item: Omit<BlogMedia, "id" | "caption">) =>
    setDraft((current) =>
      current ? { ...current, media: [...current.media, { ...item, id: mediaId(), caption: emptyText() }] } : current
    );

  const uploadMediaPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await adminFetch("/api/admin/portfolio/upload", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok || data.success !== true || typeof data.imageUrl !== "string") {
        throw new Error(translateApiError(data, t));
      }
      addMedia({ kind: "image", src: data.imageUrl });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : t.clients.somethingWentWrong });
    } finally {
      setBusy(false);
    }
  };

  const uploadVideo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) {
      setNotice({ type: "error", text: l.videoTooLarge });
      return;
    }
    setBusy(true);
    setNotice({ type: "success", text: l.uploading });
    try {
      // The file is the body: the server streams it to disk.
      const response = await adminFetch("/api/admin/blog/upload", {
        method: "POST",
        headers: { "Content-Type": file.type || "video/mp4" },
        body: file
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success !== true || typeof data.url !== "string") {
        throw new Error(data.code === "file_too_large" ? l.videoTooLarge : translateApiError(data, t));
      }
      addMedia({ kind: "video", src: data.url });
      setNotice(null);
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : t.clients.somethingWentWrong });
    } finally {
      setBusy(false);
    }
  };

  const addYoutube = () => {
    const link = window.prompt(l.youtubePrompt);
    if (!link) return;
    const id = youtubeId(link);
    if (!id) {
      setNotice({ type: "error", text: l.youtubeInvalid });
      return;
    }
    addMedia({ kind: "youtube", src: id });
  };

  const updateMedia = (id: string, change: (item: BlogMedia) => BlogMedia | null) =>
    setDraft((current) =>
      current
        ? {
            ...current,
            media: current.media.flatMap((item) => {
              if (item.id !== id) return [item];
              const next = change(item);
              return next ? [next] : [];
            })
          }
        : current
    );

  const moveMedia = (index: number, direction: -1 | 1) =>
    setDraft((current) => {
      if (!current) return current;
      const target = index + direction;
      if (target < 0 || target >= current.media.length) return current;
      const media = [...current.media];
      [media[index], media[target]] = [media[target], media[index]];
      return { ...current, media };
    });

  return (
    <AdminShell title={l.title} subtitle={l.subtitle}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setEditLanguage(adminLanguage);
            setDraft(newDraft());
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white"
          data-testid="blog-new"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {l.newPost}
        </button>
        <a
          href="/blog"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink"
        >
          {l.openSite}
        </a>
      </div>
      {draft ? null : <InstagramBlogCard onBrought={() => void load()} />}

      {notice ? (
        <p
          className={`mt-4 rounded-2xl px-4 py-3 text-sm font-semibold ${
            notice.type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
          role="status"
        >
          {notice.text}
        </p>
      ) : null}

      {draft ? (
        <section className="mt-5 rounded-3xl border border-champagne/60 bg-white p-4 shadow-soft sm:p-5" data-testid="blog-editor">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={l.language}>
            {languageOptions.map((option) => (
              <button
                key={option.code}
                type="button"
                role="tab"
                aria-selected={editLanguage === option.code}
                onClick={() => setEditLanguage(option.code)}
                className={`min-h-10 rounded-2xl border px-4 text-sm font-semibold ${
                  editLanguage === option.code ? "border-ink bg-ink text-white" : "border-champagne/70 bg-pearl text-ink"
                }`}
                data-testid={`blog-lang-${option.code}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-graphite/60">{l.oneLanguageHint}</p>

          <label className="mt-4 block">
            <span className="field-label">{l.postTitle}</span>
            <input
              className="field-control"
              value={draft.title[editLanguage]}
              maxLength={200}
              onChange={(event) =>
                setDraft({ ...draft, title: { ...draft.title, [editLanguage]: event.target.value } })
              }
              data-testid="blog-title"
            />
          </label>
          <label className="mt-4 block">
            <span className="field-label">{l.postBody}</span>
            <textarea
              className="field-control min-h-56"
              value={draft.body[editLanguage]}
              maxLength={20000}
              onChange={(event) =>
                setDraft({ ...draft, body: { ...draft.body, [editLanguage]: event.target.value } })
              }
              data-testid="blog-body"
            />
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">{l.date}</span>
              <input
                type="date"
                className="field-control"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value || draft.date })}
                data-testid="blog-date"
              />
            </label>
            <label className="flex min-h-12 items-center gap-3 self-end rounded-2xl bg-pearl px-4 py-3 text-sm font-semibold">
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(event) => setDraft({ ...draft, published: event.target.checked })}
                data-testid="blog-published"
              />
              {l.publishedCheckbox}
            </label>
          </div>

          <div className="mt-4">
            <span className="field-label">{l.photo2}</span>
            {draft.imageUrl ? (
              <div className="mt-1 flex flex-wrap items-end gap-3">
                <div className="relative h-32 w-44 overflow-hidden rounded-2xl bg-champagne-glow">
                  <Image src={draft.imageUrl} alt="" fill unoptimized sizes="176px" className="object-cover" />
                </div>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, imageUrl: "" })}
                  className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  {l.removePhoto}
                </button>
              </div>
            ) : (
              <label className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-champagne/70 bg-pearl px-4 text-sm font-semibold text-ink">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {busy ? t.common.loading : l.addPhoto}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void uploadPhoto(event)}
                  disabled={busy}
                  data-testid="blog-photo"
                />
              </label>
            )}
          </div>

          <div className="mt-5" data-testid="blog-media-editor">
            <span className="field-label">{l.media}</span>
            <p className="-mt-1 mb-2 text-xs text-graphite/60">{l.mediaHint}</p>
            <div className="grid gap-3">
              {draft.media.map((item, index) => (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-2xl border border-champagne/60 bg-pearl/60 p-3 sm:grid-cols-[11rem_1fr]"
                  data-testid={`blog-media-item-${index}`}
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-ink">
                    {item.kind === "image" ? (
                      <Image src={item.src} alt="" fill unoptimized sizes="176px" className="object-cover" />
                    ) : item.kind === "video" ? (
                      <video src={item.src} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <Image
                        src={`https://i.ytimg.com/vi/${item.src}/hqdefault.jpg`}
                        alt=""
                        fill
                        unoptimized
                        sizes="176px"
                        className="object-cover"
                      />
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {item.kind === "image" ? l.addMediaPhoto : item.kind === "video" ? l.addVideo : "YouTube"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <label className="block">
                      <span className="text-xs font-semibold text-graphite/60">{l.caption}</span>
                      <textarea
                        className="field-control mt-1 min-h-20"
                        value={item.caption[editLanguage]}
                        maxLength={1000}
                        onChange={(event) =>
                          updateMedia(item.id, (current) => ({
                            ...current,
                            caption: { ...current.caption, [editLanguage]: event.target.value }
                          }))
                        }
                        data-testid={`blog-media-caption-${index}`}
                      />
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => moveMedia(index, -1)}
                        disabled={index === 0}
                        aria-label={l.up}
                        title={l.up}
                        className="rounded-xl border border-champagne/70 bg-white p-2 disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMedia(index, 1)}
                        disabled={index === draft.media.length - 1}
                        aria-label={l.down}
                        title={l.down}
                        className="rounded-xl border border-champagne/70 bg-white p-2 disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMedia(item.id, () => null)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
                        data-testid={`blog-media-remove-${index}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {l.remove}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {l.addMediaPhoto}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void uploadMediaPhoto(event)}
                  disabled={busy}
                  data-testid="blog-media-add-photo"
                />
              </label>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink">
                <Film className="h-4 w-4" aria-hidden="true" />
                {busy ? l.uploading : l.addVideo}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="sr-only"
                  onChange={(event) => void uploadVideo(event)}
                  disabled={busy}
                  data-testid="blog-media-add-video"
                />
              </label>
              <button
                type="button"
                onClick={addYoutube}
                disabled={busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink"
                data-testid="blog-media-add-youtube"
              >
                <Youtube className="h-4 w-4" aria-hidden="true" />
                {l.addYoutube}
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="inline-flex min-h-12 items-center rounded-2xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50"
              data-testid="blog-save"
            >
              {l.save}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              disabled={busy}
              className="inline-flex min-h-12 items-center rounded-2xl border border-champagne/70 bg-white px-6 text-sm font-semibold text-ink"
            >
              {l.cancel}
            </button>
          </div>
        </section>
      ) : null}

      <section className="mt-5 grid gap-3" data-testid="blog-admin-list">
        {loading ? (
          <p className="text-sm text-graphite/60">{t.common.loading}</p>
        ) : posts.length === 0 ? (
          <p className="rounded-2xl border border-champagne/60 bg-white/80 p-5 text-sm text-graphite/70">{l.empty}</p>
        ) : (
          posts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col gap-3 rounded-3xl border border-champagne/60 bg-white/90 p-4 shadow-soft sm:flex-row sm:items-center"
              data-testid={`blog-admin-post-${post.id}`}
            >
              {post.imageUrl ? (
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-2xl bg-champagne-glow sm:w-32">
                  <Image src={post.imageUrl} alt="" fill unoptimized sizes="128px" className="object-cover" />
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-graphite/55">
                  {formatDate(post.date, adminLanguage)} ·{" "}
                  <span className={post.published ? "text-emerald-700" : "text-amber-700"}>
                    {post.published ? l.published : l.draft}
                  </span>
                  {post.instagramUrl ? (
                    <>
                      {" · "}
                      <a href={post.instagramUrl} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">
                        Instagram
                      </a>
                    </>
                  ) : null}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-ink [overflow-wrap:anywhere]">
                  {textIn(post.title, adminLanguage)}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditLanguage(adminLanguage);
                    setDraft(draftOf(post));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 text-sm font-semibold text-ink"
                  data-testid={`blog-edit-${post.id}`}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {l.edit}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      send(`/api/admin/blog/${post.id}`, "PUT", toInput({ ...draftOf(post), published: !post.published }))
                    )
                  }
                  className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 text-sm font-semibold text-ink"
                  data-testid={`blog-toggle-${post.id}`}
                >
                  {post.published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  {post.published ? l.hide : l.publish}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(l.removeConfirm)) {
                      void run(() => send(`/api/admin/blog/${post.id}`, "DELETE"));
                    }
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-700"
                  data-testid={`blog-delete-${post.id}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {l.remove}
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </AdminShell>
  );
}
