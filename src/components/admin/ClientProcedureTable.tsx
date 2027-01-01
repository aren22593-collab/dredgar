"use client";

import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { useLanguage } from "@/lib/i18n/useLanguage";
import {
  findServiceForProcedure,
  getLocalizedServiceName
} from "@/lib/services/serviceName";
import type { Booking, ClientProcedureRecord, Service } from "@/types/domain";
import ClientProcedureModal from "./ClientProcedureModal";
import { formatDate, formatNumber } from "@/lib/i18n/formatDate";

const pageSize = 20;

export default function ClientProcedureTable({
  clientId,
  services,
  records,
  newVisits = [],
  onAddVisit,
  onChange
}: {
  clientId: string;
  services: Service[];
  records: ClientProcedureRecord[];
  /** Finished visits of the calendar that are not in the history yet. */
  newVisits?: Booking[];
  /** Puts such a visit into the history and returns its records. */
  onAddVisit?: (booking: Booking) => Promise<ClientProcedureRecord[]>;
  onChange: (records: ClientProcedureRecord[]) => void;
}) {
  const { language, t } = useLanguage();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ClientProcedureRecord | null>(null);
  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const visibleRecords = useMemo(
    () => records.slice((page - 1) * pageSize, page * pageSize),
    [page, records]
  );

  const openAdd = () => {
    setEditingRecord(null);
    setModalOpen(true);
  };

  const openEdit = (record: ClientProcedureRecord) => {
    setEditingRecord(record);
    setModalOpen(true);
  };

  const saveRecord = (record: ClientProcedureRecord) => {
    const next = records.some((item) => item.id === record.id)
      ? records.map((item) => (item.id === record.id ? record : item))
      : [record, ...records];
    onChange(next);
  };

  const addVisit = async (booking: Booking) => {
    const [first] = (await onAddVisit?.(booking)) ?? [];
    if (first) openEdit(first);
  };

  const settleDebt = async (record: ClientProcedureRecord) => {
    if (!window.confirm(t.clients.debtSettleConfirm)) {
      return;
    }
    const response = await adminFetch(`/api/admin/clients/${clientId}/procedures/${record.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...record, paid: (record.paid ?? 0) + (record.debt ?? 0), debt: 0 })
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.record) {
      saveRecord(data.record);
    }
  };

  const money = (value?: number) => (value === undefined ? "-" : `${formatNumber(value)} ${t.common.amd}`);

  /** The debt of this visit in red, with a one-click "it is paid". */
  const debtCell = (record: ClientProcedureRecord) =>
    record.debt ? (
      <span className="inline-flex flex-wrap items-center gap-2" data-testid={`procedure-debt-${record.id}`}>
        <span className="rounded-full bg-red-50 px-2.5 py-1 font-bold text-red-700">{money(record.debt)}</span>
        <button
          type="button"
          onClick={() => void settleDebt(record)}
          className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {t.clients.debtSettled}
        </button>
      </span>
    ) : (
      "-"
    );

  const deleteRecord = async (record: ClientProcedureRecord) => {
    if (!window.confirm(t.clients.confirmDelete)) {
      return;
    }

    const response = await adminFetch(
      `/api/admin/clients/${clientId}/procedures/${record.id}`,
      { method: "DELETE" }
    );

    if (response.ok) {
      onChange(records.filter((item) => item.id !== record.id));
    }
  };

  const getRecordServiceName = (record: ClientProcedureRecord) => {
    const service = findServiceForProcedure(
      services,
      record.serviceId,
      record.serviceName,
      language
    );

    return service ? getLocalizedServiceName(service, language) : record.serviceName;
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-graphite/65">
          {records.length} {t.clients.procedures}
        </p>
        <button type="button" onClick={openAdd} className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.clients.addProcedure}
        </button>
      </div>

      {newVisits.map((booking) => (
        <div
          key={booking.id}
          className="mt-3 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
          data-testid={`history-new-visit-${booking.id}`}
        >
          <div className="min-w-0 text-sm">
            <p className="text-xs font-semibold text-amber-900/75">{t.clients.visitNotInHistory}</p>
            <p className="mt-1 font-semibold">
              {formatDate(booking.date, language)} · {booking.servicesSnapshot.map((service) => service.name[language]).join(", ")}
            </p>
            <p className="text-graphite/70">{money(booking.totalPrice)}</p>
          </div>
          <button
            type="button"
            onClick={() => void addVisit(booking)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white"
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            {t.clients.visitAddPayment}
          </button>
        </div>
      ))}

      {records.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-champagne/80 bg-pearl/45 p-6 text-center text-sm text-graphite">
          {t.clients.emptyTab}
        </p>
      ) : (
        <>
          <div className="mt-4 hidden max-h-[36rem] overflow-auto rounded-2xl border border-champagne/70 lg:block">
            <table className="w-full min-w-[1280px] border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-ink text-xs uppercase tracking-[0.12em] text-white">
                <tr>
                  <th className="px-3 py-3">{t.clients.date}</th>
                  <th className="px-3 py-3">{t.clients.procedures}</th>
                  <th className="px-3 py-3">{t.clients.preparation}</th>
                  <th className="px-3 py-3">{t.clients.amount}</th>
                  <th className="px-3 py-3">{t.clients.unit}</th>
                  <th className="px-3 py-3">{t.clients.area}</th>
                  <th className="px-3 py-3">{t.clients.price}</th>
                  <th className="px-3 py-3">{t.clients.paid}</th>
                  <th className="px-3 py-3">{t.clients.debt}</th>
                  <th className="px-3 py-3">{t.clients.comment}</th>
                  <th className="px-3 py-3">{t.common.edit}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((record, index) => (
                  <tr key={record.id} className={index % 2 ? "bg-pearl/55" : "bg-white"}>
                    <td className="px-3 py-3">{formatDate(record.date, language)}</td>
                    <td className="px-3 py-3 font-semibold">{getRecordServiceName(record)}</td>
                    <td className="px-3 py-3">{record.preparationName || "-"}</td>
                    <td className="px-3 py-3">{record.amount || "-"}</td>
                    <td className="px-3 py-3">{record.unit || "-"}</td>
                    <td className="px-3 py-3">{record.area || "-"}</td>
                    <td className="px-3 py-3">{record.price ? `${formatNumber(record.price)} ${t.common.amd}` : "-"}</td>
                    <td className="whitespace-nowrap px-3 py-3">{money(record.paid)}</td>
                    <td className="px-3 py-3">{debtCell(record)}</td>
                    <td className="max-w-xs px-3 py-3 text-graphite/70">{record.comment || record.doctorNotes || "-"}</td>
                    <td className="px-3 py-3">
                      <div className="flex gap-2">
                        <button type="button" onClick={() => openEdit(record)} data-testid={`procedure-edit-${record.id}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-champagne/70 bg-white" aria-label={t.common.edit}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => void deleteRecord(record)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700" aria-label={t.common.delete}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid gap-3 lg:hidden">
            {visibleRecords.map((record) => (
              <article key={record.id} className="rounded-2xl border border-champagne/70 bg-pearl/45 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-graphite/55">{formatDate(record.date, language)}</p>
                    <p className="mt-1 font-semibold">{getRecordServiceName(record)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEdit(record)} data-testid={`procedure-edit-${record.id}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white" aria-label={t.common.edit}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => void deleteRecord(record)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700" aria-label={t.common.delete}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-1 text-sm text-graphite/75">
                  <span>{t.clients.preparation}: {record.preparationName || "-"}</span>
                  <span>{t.clients.amount}: {record.amount || "-"} {record.unit || ""}</span>
                  <span>{t.clients.area}: {record.area || "-"}</span>
                  <span>{t.clients.price}: {record.price !== undefined ? formatNumber(record.price) : "-"} {t.common.amd}</span>
                  <span>{t.clients.paid}: {money(record.paid)}</span>
                  <span>{t.clients.debt}: {debtCell(record)}</span>
                  <span>{t.clients.comment}: {record.comment || record.doctorNotes || "-"}</span>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-sm font-semibold">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="min-h-10 rounded-xl border border-champagne/70 bg-white px-4 disabled:opacity-40">
              {t.clients.previous}
            </button>
            <span>{t.clients.page} {page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="min-h-10 rounded-xl border border-champagne/70 bg-white px-4 disabled:opacity-40">
              {t.clients.next}
            </button>
          </div>
        </>
      )}

      <ClientProcedureModal clientId={clientId} services={services} open={modalOpen} record={editingRecord} onClose={() => setModalOpen(false)} onSaved={saveRecord} />
    </>
  );
}
