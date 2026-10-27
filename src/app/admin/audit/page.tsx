"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin/adminFetch";
import type { AuditAction, AuditEntry, AuditTarget } from "@/lib/audit/auditLog";
import { formatDateTime as formatInstant } from "@/lib/i18n/formatDate";
import { useLanguage } from "@/lib/i18n/useLanguage";

/** Who viewed, changed or deleted client data, newest first (?clientId= for one client). */
function AuditLog() {
  const { language, t } = useLanguage();
  const clientId = useSearchParams().get("clientId") ?? "";
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  useEffect(() => {
    const query = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
    adminFetch(`/api/admin/audit${query}`)
      .then((response) => response.json())
      .then((data) => {
        setEntries(data.entries ?? []);
        setClientNames(data.clientNames ?? {});
      })
      .catch(() => setEntries([]));
  }, [clientId]);

  const actionLabel: Record<AuditAction, string> = {
    view: t.clients.auditActionView,
    list: t.clients.auditActionList,
    create: t.clients.auditActionCreate,
    update: t.clients.auditActionUpdate,
    delete: t.clients.auditActionDelete,
    export: t.clients.auditActionExport,
    anonymize: t.clients.auditActionAnonymize,
    consent: t.clients.auditActionConsent,
    import: t.clients.auditActionImport,
    message: t.clients.auditActionMessage,
    archive: t.clients.auditActionArchive,
    restore: t.clients.auditActionRestore
  };
  const targetLabel: Record<AuditTarget, string> = {
    client: t.clients.auditTargetClient,
    clients: t.clients.auditTargetClients,
    photo: t.clients.auditTargetPhoto,
    note: t.clients.auditTargetNote,
    procedure: t.clients.auditTargetProcedure,
    booking: t.clients.auditTargetBooking,
    portfolio: t.clients.auditTargetPortfolio,
    calendar: t.clients.auditTargetCalendar,
    audit: t.clients.auditTargetAudit
  };

  return (
    <AdminShell title={t.clients.auditTitle} subtitle={t.clients.auditSubtitle}>
      <section className="overflow-x-auto rounded-3xl border border-champagne/60 bg-white/86 shadow-soft" data-testid="audit-log">
        {entries === null ? (
          <p className="p-6 text-sm">{t.common.loading}</p>
        ) : entries.length === 0 ? (
          <p className="p-6 text-sm">{t.clients.auditEmpty}</p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-pearl text-xs uppercase tracking-[0.12em] text-graphite/60">
              <tr>
                <th className="px-4 py-3">{t.clients.auditWhen}</th>
                <th className="px-4 py-3">{t.clients.auditWho}</th>
                <th className="px-4 py-3">{t.clients.auditWhat}</th>
                <th className="px-4 py-3">{t.clients.auditClient}</th>
                <th className="px-4 py-3">{t.clients.auditDetails}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => (
                <tr key={`${entry.at}-${index}`} className="border-t border-champagne/40" data-testid="audit-row">
                  <td className="whitespace-nowrap px-4 py-3">{formatInstant(entry.at, language)}</td>
                  <td className="px-4 py-3">
                    {entry.actor}
                    <span className="block text-xs text-graphite/60">{entry.ip}</span>
                  </td>
                  <td className="px-4 py-3">
                    {actionLabel[entry.action] ?? entry.action} · {targetLabel[entry.target] ?? entry.target}
                  </td>
                  <td className="px-4 py-3">
                    {entry.clientId ? (
                      clientNames[entry.clientId] ? (
                        <Link href={`/admin/clients/${entry.clientId}`} className="underline underline-offset-2">
                          {clientNames[entry.clientId]}
                        </Link>
                      ) : (
                        <span className="text-graphite/60">{t.clients.auditDeletedClient}</span>
                      )
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-graphite/70">{entry.details ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AdminShell>
  );
}

export default function AdminAuditPage() {
  return (
    <Suspense>
      <AuditLog />
    </Suspense>
  );
}
