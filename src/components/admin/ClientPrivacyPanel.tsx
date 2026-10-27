"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, History, ShieldCheck, Trash2 } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { PRIVACY_POLICY_VERSION } from "@/data/privacyPolicy";
import { formatDateTime as formatInstant } from "@/lib/i18n/formatDate";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { Client, ConsentChannel, ConsentKind } from "@/types/domain";

/**
 * The client card's personal-data block: the consent journal, "download all
 * data" and "delete / anonymize" (with a confirmation), and the activity log
 * of this client.
 */
export default function ClientPrivacyPanel({
  client,
  onAnonymized
}: {
  client: Client;
  onAnonymized: () => void;
}) {
  const { language, t } = useLanguage();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const kindLabel: Record<ConsentKind, string> = {
    data: t.clients.consentKindData,
    marketing: t.clients.consentKindMarketing,
    photos: t.clients.consentKindPhotos,
    portfolio: t.clients.consentKindPortfolio
  };
  const channelLabel: Record<ConsentChannel, string> = {
    website: t.clients.consentChannelWebsite,
    clinic: t.clients.consentChannelClinic,
    sms: "SMS",
    telegram: "Telegram",
    whatsapp: "WhatsApp"
  };
  const journal = [...(client.consents ?? [])].reverse();

  const anonymize = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch(`/api/admin/clients/${client.id}/anonymize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true })
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }
      setConfirmOpen(false);
      onAnonymized();
    } catch (anonymizeError) {
      setError(anonymizeError instanceof Error ? anonymizeError.message : t.clients.somethingWentWrong);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-4 grid gap-4 lg:grid-cols-2" data-testid="client-privacy">
      <div className="rounded-2xl border border-champagne/55 bg-pearl/45 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {t.clients.consentJournal}
        </h3>
        {journal.length ? (
          <ul className="mt-3 grid gap-2 text-sm" data-testid="client-consent-journal">
            {journal.map((record, index) => (
              <li key={`${record.at}-${record.kind}-${index}`} className="rounded-xl bg-white px-3 py-2">
                <strong className="font-semibold">{kindLabel[record.kind]}</strong>
                {" — "}
                <span className={record.granted ? "text-emerald-700" : "text-red-700"}>
                  {record.granted ? t.clients.consentGranted : t.clients.consentRevoked}
                </span>
                <span className="block text-xs text-graphite/65">
                  {formatInstant(record.at, language)} · {channelLabel[record.channel]} ·{" "}
                  {t.clients.consentPolicyVersion} {record.policyVersion}
                  {record.granted && record.kind === "data" && record.policyVersion !== PRIVACY_POLICY_VERSION
                    ? ` (${t.clients.consentPolicyOld})`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-graphite/65">{t.clients.consentJournalEmpty}</p>
        )}
      </div>

      <div className="rounded-2xl border border-champagne/55 bg-pearl/45 p-4">
        <h3 className="text-sm font-semibold">{t.clients.privacyRights}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={`/api/admin/clients/${client.id}/data-export`}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
            data-testid="client-data-export"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.clients.exportClientData}
          </a>
          <Link
            href={`/admin/audit?clientId=${encodeURIComponent(client.id)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            {t.clients.auditTitle}
          </Link>
          <button
            type="button"
            onClick={() => {
              setUnderstood(false);
              setError("");
              setConfirmOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700"
            data-testid="client-anonymize"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t.clients.anonymizeClient}
          </button>
        </div>

        {confirmOpen ? (
          <div
            className="mt-4 rounded-2xl border border-red-200 bg-white p-4"
            role="alertdialog"
            aria-labelledby="anonymize-title"
            data-testid="client-anonymize-confirm"
          >
            <p id="anonymize-title" className="font-semibold text-red-700">
              {t.clients.anonymizeTitle}
            </p>
            <p className="mt-2 text-sm text-graphite/80">{t.clients.anonymizeText}</p>
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={understood}
                onChange={(event) => setUnderstood(event.target.checked)}
                data-testid="client-anonymize-understood"
              />
              {t.clients.anonymizeConfirm}
            </label>
            {error ? <p className="mt-2 text-sm font-semibold text-red-700">{error}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!understood || busy}
                onClick={() => void anonymize()}
                className="min-h-11 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="client-anonymize-submit"
              >
                {busy ? t.common.loading : t.clients.anonymizeButton}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
