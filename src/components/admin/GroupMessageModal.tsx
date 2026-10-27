"use client";

import { useState } from "react";
import { Send, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { smsParts } from "@/lib/sms/templates";
import type { Client, MessageChannel } from "@/types/domain";
import type { GroupDeliveryResult, GroupMessagePurpose } from "@/lib/messaging/groupMessage";
import { ChannelBadge } from "@/components/ChannelIcon";

/** Clients per request: matches GROUP_MESSAGE_CHUNK on the server. */
const CHUNK = 25;
const MAX_LENGTH = 1000;

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);

const sentStatuses = new Set(["sent", "sent_sms_fallback"]);
const queuedStatuses = new Set(["queued", "retrying"]);

/** Write one text and send it to the selected clients, each in their own channel. */
export default function GroupMessageModal({
  clients,
  onClose
}: {
  clients: Client[];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const g = t.groupMessage;
  const [text, setText] = useState("");
  const [purpose, setPurpose] = useState<GroupMessagePurpose>("offer");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<GroupDeliveryResult[] | null>(null);
  // When the results came: a queued item due later than this waits for the quiet hours to end.
  const [resultsAt, setResultsAt] = useState(0);
  const [error, setError] = useState("");

  const channelCounts = clients.reduce<Record<MessageChannel, number>>(
    (counts, client) => {
      counts[client.preferredChannel ?? "sms"] += 1;
      return counts;
    },
    { sms: 0, whatsapp: 0, telegram: 0 }
  );
  const withoutConsent = clients.filter((client) => client.marketingConsent !== true || client.isBlacklisted).length;
  const size = smsParts(text);

  const send = async () => {
    if (!text.trim() || !window.confirm(fill(g.confirm, { count: clients.length }))) {
      return;
    }
    setError("");
    setResults(null);
    const collected: GroupDeliveryResult[] = [];
    setProgress({ done: 0, total: clients.length });

    try {
      for (let index = 0; index < clients.length; index += CHUNK) {
        const chunk = clients.slice(index, index + CHUNK);
        const response = await adminFetch("/api/admin/clients/group-message", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientIds: chunk.map((client) => client.id), text, purpose })
        });
        const data = await response.json();
        if (!response.ok || data.success !== true) {
          throw new Error(translateApiError(data, t));
        }
        collected.push(...(data.results as GroupDeliveryResult[]));
        setProgress({ done: Math.min(index + CHUNK, clients.length), total: clients.length });
      }
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : t.clients.somethingWentWrong);
    } finally {
      setProgress(null);
      // Whatever went out before an error is still shown.
      setResultsAt(Date.now());
      setResults(collected);
    }
  };

  const statusText = (result: GroupDeliveryResult) => {
    if (result.status === "queued") {
      return result.scheduledAt && new Date(result.scheduledAt).getTime() > resultsAt + 60_000
        ? fill(g.status_queued, {
            time: new Date(result.scheduledAt).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })
          })
        : g.status_queuedOff;
    }
    return g[`status_${result.status}`];
  };

  const statusClass = (result: GroupDeliveryResult) =>
    sentStatuses.has(result.status)
      ? "text-emerald-700"
      : queuedStatuses.has(result.status)
        ? "text-amber-700"
        : "text-[#7A342F]";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="group-message-title">
      <section className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 shadow-premium sm:max-w-3xl sm:rounded-3xl sm:p-6" data-testid="group-message-modal">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="group-message-title" className="text-2xl font-semibold">{g.title}</h2>
            <p className="mt-1 text-sm font-semibold text-graphite/70">{fill(g.recipients, { count: clients.length })}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(progress)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-ink shadow-sm disabled:opacity-50"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {results ? (
          <div className="mt-5" data-testid="group-message-results">
            <h3 className="text-lg font-semibold">{g.resultTitle}</h3>
            <p className="mt-1 text-sm font-semibold">
              {fill(g.resultSummary, {
                sent: results.filter((result) => sentStatuses.has(result.status)).length,
                queued: results.filter((result) => queuedStatuses.has(result.status)).length,
                notSent: results.filter((result) => !sentStatuses.has(result.status) && !queuedStatuses.has(result.status)).length
              })}
            </p>
            {error ? <p className="mt-2 rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <div className="mt-3 overflow-x-auto rounded-2xl border border-champagne/60 bg-white">
              <table className="w-full table-fixed text-left text-sm sm:table-auto sm:min-w-[560px]">
                <thead className="bg-pearl text-xs uppercase tracking-[0.12em] text-graphite/60">
                  <tr>
                    <th className="px-3 py-2 [overflow-wrap:anywhere]">{g.columnClient}</th>
                    <th className="w-32 px-3 py-2 [overflow-wrap:anywhere] sm:w-auto">{g.columnChannel}</th>
                    <th className="px-3 py-2 [overflow-wrap:anywhere]">{g.columnResult}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => (
                    <tr key={result.clientId} className="border-t border-champagne/40" data-testid={`group-result-${result.clientId}`}>
                      <td className="px-3 py-2 font-semibold [overflow-wrap:anywhere]">{result.clientName || result.clientId}</td>
                      <td className="px-3 py-2">
                        <ChannelBadge channel={result.channel} />
                      </td>
                      <td className={`px-3 py-2 font-semibold [overflow-wrap:anywhere] ${statusClass(result)}`}>
                        {statusText(result)}
                        {result.error && result.status !== "sent" ? (
                          <span className="block text-xs font-normal text-graphite/60">{result.error}</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white"
            >
              {t.common.close}
            </button>
          </div>
        ) : (
          <div className="mt-5 grid gap-4">
            <p className="rounded-2xl bg-white/80 p-3 text-sm text-graphite/80">
              {fill(g.byChannel, channelCounts)}
            </p>
            <fieldset>
              <legend className="field-label">{g.purpose}</legend>
              <div className="grid gap-2">
                {(["offer", "info"] as const).map((value) => (
                  <label key={value} className="flex min-h-11 items-center gap-3 rounded-2xl bg-white/80 px-3 py-2 text-sm font-semibold">
                    <input
                      type="radio"
                      name="group-purpose"
                      value={value}
                      checked={purpose === value}
                      onChange={() => setPurpose(value)}
                    />
                    {value === "offer" ? g.purposeOffer : g.purposeInfo}
                  </label>
                ))}
              </div>
              {purpose === "offer" && withoutConsent > 0 ? (
                <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
                  {fill(g.noConsentCount, { count: withoutConsent })}
                </p>
              ) : null}
            </fieldset>
            <label>
              <span className="field-label">{g.text}</span>
              <textarea
                className="field-control min-h-36"
                value={text}
                maxLength={MAX_LENGTH}
                onChange={(event) => setText(event.target.value)}
                data-testid="group-message-text"
              />
              <span className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-graphite/65">
                <span>{g.textHint}</span>
                <span>
                  {t.sms.smsLength}: {size.characters} · {t.sms.smsParts}: {size.parts}
                </span>
              </span>
            </label>
            {error ? <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <button
              type="button"
              onClick={() => void send()}
              disabled={!text.trim() || Boolean(progress) || clients.length === 0}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {progress ? fill(g.sending, progress) : g.send}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
