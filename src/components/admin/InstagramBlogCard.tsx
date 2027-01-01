"use client";

import { useEffect, useState } from "react";
import { Instagram, RefreshCw, Unplug } from "lucide-react";
import type { Language } from "@/data/translations";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";

type Status = { connected: boolean; username?: string; lastSyncAt?: string; keyRejected?: boolean };

const labels: Record<
  Language,
  Record<
    | "title" | "about" | "connect" | "key" | "keyHint" | "save" | "cancel" | "connected" | "check" | "latest"
    | "disconnect" | "disconnectConfirm" | "working" | "none" | "rejected" | "newKey",
    string
  > & { added: (count: number) => string }
> = {
  hy: {
    title: "Instagram",
    about: "Instagram-ի նոր պոստերը գալիս են այստեղ որպես թաքցված գրառում։ Կայքում երևում են միայն այն ժամանակ, երբ սեղմեք «Հրապարակել»։",
    connect: "Կապել Instagram-ը",
    key: "Instagram-ի բանալին",
    keyHint: "Տեղադրեք Meta-ի էջից պատճենած բանալին։ Այն ուրիշ ոչ ոքի մի ուղարկեք։",
    save: "Կապել",
    cancel: "Չեղարկել",
    connected: "Կապված է",
    check: "Ստուգել նոր պոստերը",
    latest: "Բերել վերջին 10 պոստը",
    disconnect: "Անջատել",
    disconnectConfirm: "Անջատե՞լ Instagram-ը։ Արդեն բերված գրառումները կմնան։",
    working: "Սպասեք, պոստերը բերվում են…",
    none: "Նոր պոստեր չկան։",
    added: (count) => `Բերվեց ${count} պոստ։ Դրանք թաքցված են, նայեք և հրապարակեք։`,
    rejected: "Instagram-ն այլևս չի ընդունում բանալին։ Տեղադրեք նորը։",
    newKey: "Նոր բանալի"
  },
  ru: {
    title: "Instagram",
    about: "Новые посты из Instagram приходят сюда скрытыми. На сайте они появятся, только когда вы нажмёте «Опубликовать».",
    connect: "Подключить Instagram",
    key: "Ключ Instagram",
    keyHint: "Вставьте ключ, скопированный со страницы Meta. Никому другому его не отправляйте.",
    save: "Подключить",
    cancel: "Отмена",
    connected: "Подключён",
    check: "Проверить новые посты",
    latest: "Загрузить последние 10 постов",
    disconnect: "Отключить",
    disconnectConfirm: "Отключить Instagram? Уже загруженные записи останутся.",
    working: "Подождите, посты загружаются…",
    none: "Новых постов нет.",
    added: (count) => `Загружено постов: ${count}. Они скрыты: посмотрите и опубликуйте.`,
    rejected: "Instagram больше не принимает ключ. Вставьте новый.",
    newKey: "Новый ключ"
  },
  en: {
    title: "Instagram",
    about: "New Instagram posts arrive here hidden. They appear on the site only when you press \"Publish\".",
    connect: "Connect Instagram",
    key: "Instagram key",
    keyHint: "Paste the key copied from the Meta page. Do not send it to anyone else.",
    save: "Connect",
    cancel: "Cancel",
    connected: "Connected",
    check: "Check for new posts",
    latest: "Bring the last 10 posts",
    disconnect: "Disconnect",
    disconnectConfirm: "Disconnect Instagram? Posts already brought will stay.",
    working: "Please wait, bringing the posts…",
    none: "No new posts.",
    added: (count) => `Posts brought: ${count}. They are hidden: look at them and publish.`,
    rejected: "Instagram no longer accepts the key. Paste a new one.",
    newKey: "New key"
  }
};

/** Blog page: connects the doctor's Instagram and brings its posts as hidden drafts. */
export default function InstagramBlogCard({ onBrought }: { onBrought: () => void }) {
  const { language, t } = useLanguage();
  const l = labels[language];
  const [status, setStatus] = useState<Status | null>(null);
  const [entering, setEntering] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch("/api/admin/instagram")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data) setStatus(data as Status);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const send = async (url: string, method: "POST" | "DELETE", body?: object) => {
    setBusy(true);
    setNotice(null);
    try {
      const response = await adminFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) throw new Error(translateApiError(data, t));
      return data;
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error && error.message ? error.message : t.clients.somethingWentWrong });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const connect = async () => {
    const data = await send("/api/admin/instagram", "POST", { token: key.trim() });
    if (!data) return;
    setKey("");
    setEntering(false);
    setStatus(data as Status);
  };

  const bring = async (latest?: number) => {
    const data = await send("/api/admin/instagram/sync", "POST", { latest });
    if (!data) return;
    setNotice({ ok: true, text: data.added ? l.added(data.added) : l.none });
    setStatus((current) => (current ? { ...current, keyRejected: false } : current));
    if (data.added) onBrought();
  };

  const disconnect = async () => {
    if (!window.confirm(l.disconnectConfirm)) return;
    if (await send("/api/admin/instagram", "DELETE")) setStatus({ connected: false });
  };

  if (!status) return null;

  const button =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold text-ink disabled:opacity-50";

  return (
    <section className="mt-4 rounded-3xl border border-champagne/60 bg-white/90 p-4 shadow-soft" data-testid="instagram-card">
      <div className="flex flex-wrap items-center gap-2">
        <Instagram className="h-5 w-5 text-ink" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-ink">{l.title}</h2>
        {status.connected ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {l.connected}{status.username ? ` · @${status.username}` : ""}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-graphite/70">{l.about}</p>
      {status.keyRejected ? <p className="mt-2 text-sm font-semibold text-red-700">{l.rejected}</p> : null}

      {entering ? (
        <form
          className="mt-3 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void connect();
          }}
        >
          <label className="block">
            <span className="field-label">{l.key}</span>
            <input
              type="password"
              autoComplete="off"
              className="field-control"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              data-testid="instagram-key"
            />
            <span className="mt-1 block text-xs text-graphite/60">{l.keyHint}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || key.trim().length < 20}
              className={`${button} !border-ink !bg-ink !text-white`}
              data-testid="instagram-save"
            >
              {l.save}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setKey("");
                setEntering(false);
              }}
            >
              {l.cancel}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {status.connected && !status.keyRejected ? (
            <>
              <button type="button" className={button} disabled={busy} onClick={() => void bring()} data-testid="instagram-check">
                <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
                {l.check}
              </button>
              <button type="button" className={button} disabled={busy} onClick={() => void bring(10)} data-testid="instagram-latest">
                {l.latest}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`${button} !border-ink !bg-ink !text-white`}
              onClick={() => setEntering(true)}
              data-testid="instagram-connect"
            >
              {status.connected ? l.newKey : l.connect}
            </button>
          )}
          {status.connected ? (
            <button type="button" className={button} disabled={busy} onClick={() => void disconnect()}>
              <Unplug className="h-4 w-4" aria-hidden="true" />
              {l.disconnect}
            </button>
          ) : null}
        </div>
      )}
      {busy && !entering ? <p className="mt-3 text-sm font-semibold text-graphite/70">{l.working}</p> : null}
      {notice ? (
        <p className={`mt-3 text-sm font-semibold ${notice.ok ? "text-emerald-800" : "text-red-700"}`} role="status" data-testid="instagram-notice">
          {notice.text}
        </p>
      ) : null}
    </section>
  );
}
