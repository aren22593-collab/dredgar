"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { adminFetch } from "@/lib/admin/adminFetch";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import type { Client, ClientFlagMode, ClientStatus, MessageChannel } from "@/types/domain";
import { blacklistModeOf, vipModeOf } from "@/lib/clients/clientSegments";
import { ChannelPicker } from "@/components/ChannelIcon";

type ClientEditorModalProps = {
  client?: Client | null;
  open: boolean;
  onClose: () => void;
  onSaved: (client: Client) => void;
};

type Answer = "unknown" | "yes" | "no";

const answerOf = (value: boolean | undefined): Answer =>
  value === true ? "yes" : value === false ? "no" : "unknown";

/** "Not asked" is not sent: it never overwrites an answer. */
const consentField = (key: string, answer: Answer) =>
  answer === "unknown" ? {} : { [key]: answer === "yes" };

const emptyForm = {
  firstName: "",
  lastName: "",
  middleName: "",
  phone: "",
  email: "",
  birthDate: "",
  address: "",
  comment: "",
  notes: "",
  discount: "",
  status: "active" as ClientStatus,
  marketing: "unknown" as Answer,
  photos: "unknown" as Answer,
  portfolio: "unknown" as Answer,
  vipMode: "auto" as ClientFlagMode,
  blacklistMode: "auto" as ClientFlagMode,
  preferredChannel: "sms" as MessageChannel
};

/** The card's first and last name: its own fields, or split from the full name for older cards. */
const cardNames = (client: Client) => {
  if (client.firstName || client.lastName) {
    return { firstName: client.firstName ?? "", lastName: client.lastName ?? "" };
  }
  const [first = "", ...rest] = client.fullName.trim().split(/\s+/);
  return { firstName: first, lastName: rest.join(" ") };
};

export default function ClientEditorModal({
  client,
  open,
  onClose,
  onSaved
}: ClientEditorModalProps) {
  const { t } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setError("");
      setForm(
        client
          ? {
            ...cardNames(client),
            middleName: client.middleName ?? "",
            phone: client.phone,
            email: client.email ?? "",
            birthDate: client.birthDate ?? "",
            address: client.address ?? "",
            comment: client.comment ?? "",
            notes: client.notes ?? "",
            discount: client.discount?.toString() ?? "",
            status: client.status,
            marketing: answerOf(client.marketingConsent),
            photos: answerOf(client.photosConsent),
            portfolio: answerOf(client.portfolioConsent),
            vipMode: vipModeOf(client),
            blacklistMode: blacklistModeOf(client),
            preferredChannel: client.preferredChannel ?? "sms"
          }
          : emptyForm
      );
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [client, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose, open, saving]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const saveClient = async () => {
    setSaving(true);
    setError("");

    try {
      const response = await adminFetch(
        client ? `/api/admin/clients/${client.id}` : "/api/admin/clients",
        {
          method: client ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            fullName: [form.firstName.trim(), form.lastName.trim()].filter(Boolean).join(" "),
            marketing: undefined,
            photos: undefined,
            portfolio: undefined,
            ...consentField("marketingConsent", form.marketing),
            ...consentField("photosConsent", form.photos),
            ...consentField("portfolioConsent", form.portfolio)
          })
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(translateApiError(data, t));
      }

      onSaved(data.client);
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : t.clients.somethingWentWrong
      );
    } finally {
      setSaving(false);
    }
  };

  const update = <Key extends keyof typeof form>(key: Key, value: (typeof form)[Key]) =>
    setForm((current) => ({ ...current, [key]: value }));

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end bg-ink/35 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={client ? t.clients.editClientCard : t.clients.addClient}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-champagne/60 bg-[#F8F3EF] p-5 shadow-premium sm:max-w-3xl sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl font-semibold">
            {client ? t.clients.editClientCard : t.clients.addClient}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-champagne/70 bg-white"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* First name, last name and father's name each in its own field (Aren, Jan 2027). */}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <label>
            <span className="field-label">{t.clients.firstName}</span>
            <input className="field-control" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} autoComplete="off" required data-testid="client-first-name" />
          </label>
          <label>
            <span className="field-label">{t.clients.lastName}</span>
            <input className="field-control" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} autoComplete="off" data-testid="client-last-name" />
          </label>
          <label>
            <span className="field-label">{t.clients.middleName}</span>
            <input className="field-control" value={form.middleName} onChange={(event) => update("middleName", event.target.value)} autoComplete="off" data-testid="client-middle-name" />
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label>
            <span className="field-label">{t.clients.phone}</span>
            <input className="field-control" value={form.phone} onChange={(event) => update("phone", event.target.value)} />
          </label>
          <label>
            <span className="field-label">{t.clients.email}</span>
            <input className="field-control" value={form.email} onChange={(event) => update("email", event.target.value)} />
          </label>
          <label>
            <span className="field-label">{t.clients.birthDate}</span>
            <input type="date" className="field-control" value={form.birthDate} onChange={(event) => update("birthDate", event.target.value)} />
          </label>
          <label>
            <span className="field-label">{t.clients.address}</span>
            <input className="field-control" value={form.address} onChange={(event) => update("address", event.target.value)} />
          </label>
          <label>
            <span className="field-label">{t.clients.status}</span>
            <select className="field-control" value={form.status} onChange={(event) => update("status", event.target.value as ClientStatus)}>
              {([
                ["active", t.clients.active],
                ["sleeping", t.clients.sleeping],
                ["lost", t.clients.lost],
                ["new", t.clients.newClient],
                ["vip", t.clients.vip],
                ["blacklist", t.clients.blacklist],
                ["inactive", t.clients.inactive]
              ] as [ClientStatus, string][]).map(([status, label]) => (
                <option key={status} value={status}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">{t.clients.marketingConsent}</span>
            <select
              className="field-control"
              value={form.marketing}
              onChange={(event) => update("marketing", event.target.value as Answer)}
              data-testid="client-editor-marketing"
            >
              <option value="unknown">{t.clients.marketingUnknown}</option>
              <option value="yes">{t.clients.marketingYes}</option>
              <option value="no">{t.clients.marketingNo}</option>
            </select>
          </label>
          {(["photos", "portfolio"] as const).map((key) => (
            <label key={key}>
              <span className="field-label">
                {key === "photos" ? t.clients.photosConsent : t.clients.portfolioConsent}
              </span>
              <select
                className="field-control"
                value={form[key]}
                onChange={(event) => update(key, event.target.value as Answer)}
                data-testid={`client-editor-${key}`}
              >
                <option value="unknown">{t.clients.consentNotGiven}</option>
                <option value="yes">{t.clients.marketingYes}</option>
                <option value="no">{t.clients.consentWithdrawn}</option>
              </select>
            </label>
          ))}
          <label>
            <span className="field-label">{t.clients.discountPercent}</span>
            <input
              type="number"
              min={0}
              max={100}
              className="field-control"
              value={form.discount}
              onChange={(event) => update("discount", event.target.value)}
              data-testid="client-editor-discount"
            />
            <span className="mt-1 block text-xs text-graphite/60">{t.clients.discountHint}</span>
          </label>
          <fieldset className="sm:col-span-2" data-testid="client-editor-channel">
            <legend className="field-label">{t.channels.title}</legend>
            <p className="-mt-1 mb-2 text-xs text-graphite/60">{t.channels.hint}</p>
            <ChannelPicker
              value={form.preferredChannel}
              onChange={(channel) => update("preferredChannel", channel)}
              name="client-channel"
            />
          </fieldset>
          <label className="sm:col-span-2">
            <span className="field-label">{t.clients.comment}</span>
            <textarea className="field-control min-h-24" value={form.comment} onChange={(event) => update("comment", event.target.value)} />
          </label>
          <label className="sm:col-span-2">
            <span className="field-label">{t.clients.notes}</span>
            <textarea className="field-control min-h-24" value={form.notes} onChange={(event) => update("notes", event.target.value)} />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-4">
          {(
            [
              ["vipMode", t.clients.vip],
              ["blacklistMode", t.clients.blacklist]
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 text-sm font-semibold">
              {label}
              <select
                className="field-control min-h-10 w-auto"
                value={form[key]}
                onChange={(event) => update(key, event.target.value as ClientFlagMode)}
                data-testid={`client-editor-${key}`}
              >
                <option value="auto">{t.clients.flagAuto}</option>
                <option value="on">{t.clients.flagOn}</option>
                <option value="off">{t.clients.flagOff}</option>
              </select>
            </label>
          ))}
        </div>

        {error ? <p className="mt-4 text-sm font-semibold text-[#9E433D]">{error}</p> : null}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-2xl border border-champagne/70 bg-white px-5 text-sm font-semibold">
            {t.common.cancel}
          </button>
          <button type="button" disabled={saving} onClick={saveClient} className="min-h-11 rounded-2xl bg-ink px-5 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? t.common.loading : t.common.save}
          </button>
        </div>
      </section>
    </div>,
    document.body
  );
}
