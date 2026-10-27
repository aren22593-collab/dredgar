"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { adminFetch } from "@/lib/admin/adminFetch";
import AdminShell from "@/components/admin/AdminShell";
import { translateApiError } from "@/lib/i18n/apiError";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { defaultSettings } from "@/lib/data/defaultData";
import type { Settings } from "@/types/domain";
import ClientRulesSettings from "@/components/admin/ClientRulesSettings";
import ClinicAddressLink from "@/components/ClinicAddressLink";
import { resolveClientRules } from "@/lib/clients/clientSegments";
import { resolveClinicProfile } from "@/lib/settings/clinicProfile";
import type { ClinicProfile } from "@/types/domain";

type LocalizedClinicField = "name" | "doctorName" | "specialization" | "address";

export default function AdminSettingsPage() {
  const { languageOptions, t } = useLanguage();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [backupsEncrypted, setBackupsEncrypted] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const clinic = resolveClinicProfile(settings);
  const updateClinic = (changes: Partial<ClinicProfile>) =>
    setSettings({ ...settings, clinic: { ...clinic, ...changes } });
  const localizedFields: Array<{ field: LocalizedClinicField; label: string }> = [
    { field: "name", label: t.settings.clinicName },
    { field: "doctorName", label: t.settings.doctorName },
    { field: "specialization", label: t.settings.specialization },
    { field: "address", label: t.settings.address }
  ];

  useEffect(() => {
    adminFetch("/api/admin/settings")
      .then((response) => response.json())
      .then((data) => {
        setSettings(data.settings ?? defaultSettings);
        setBackupsEncrypted(typeof data.backupsEncrypted === "boolean" ? data.backupsEncrypted : null);
      })
      .catch(() => setSettings(defaultSettings));
  }, []);

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);

    try {
      const response = await adminFetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // The rules are always sent complete (defaults filled in).
        body: JSON.stringify({
          ...settings,
          clinic,
          // The old one-language field follows the Armenian address.
          address: clinic.address.hy,
          clientRules: resolveClientRules(settings)
        })
      });
      const data = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(translateApiError(data, t));
      }

      setSettings(data.settings ?? settings);
      setNotice({ type: "success", text: t.common.saved });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : t.clients.somethingWentWrong
      });
    }
  };

  return (
    <AdminShell title={t.settings.title} subtitle={t.settings.subtitle}>
      <form
        onSubmit={saveSettings}
        className="rounded-3xl border border-champagne/60 bg-white/86 p-5 shadow-soft"
      >
        <section data-testid="settings-clinic">
          <h2 className="text-lg font-semibold">{t.settings.clinicSection}</h2>
          <p className="mt-1 text-sm text-graphite/70">{t.settings.clinicSectionHint}</p>
          {localizedFields.map(({ field, label }) => (
            <div key={field} className="mt-4 grid gap-3 lg:grid-cols-3">
              {languageOptions.map((option) => (
                <label key={option.code}>
                  <span className="field-label">
                    {label} ({option.shortLabel})
                  </span>
                  <input
                    className="field-control min-h-12"
                    data-testid={`settings-clinic-${field}-${option.code}`}
                    value={clinic[field][option.code]}
                    onChange={(event) =>
                      updateClinic({
                        [field]: { ...clinic[field], [option.code]: event.target.value }
                      })
                    }
                  />
                  {field === "address" && clinic.address[option.code].trim() ? (
                    <ClinicAddressLink
                      address={clinic.address[option.code]}
                      title={t.settings.checkOnMap}
                      className="mt-2 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-graphite/75"
                    />
                  ) : null}
                </label>
              ))}
            </div>
          ))}
          <p className="mt-2 text-xs text-graphite/65">{t.settings.addressMapHint}</p>
        </section>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <label>
            <span className="field-label">{t.settings.facebook}</span>
            <input
              className="field-control min-h-12"
              value={clinic.facebookUrl}
              placeholder="https://www.facebook.com/..."
              onChange={(event) => updateClinic({ facebookUrl: event.target.value })}
            />
          </label>
          <label>
            <span className="field-label">{t.settings.phone}</span>
            <input
              className="field-control min-h-12"
              value={settings.phone}
              onChange={(event) =>
                setSettings({ ...settings, phone: event.target.value })
              }
            />
          </label>
          <label>
            <span className="field-label">{t.settings.instagram}</span>
            <input
              className="field-control min-h-12"
              value={settings.instagramUrl}
              onChange={(event) =>
                setSettings({ ...settings, instagramUrl: event.target.value })
              }
            />
          </label>
          <label>
            <span className="field-label">{t.settings.bookingHorizonDays}</span>
            <input
              className="field-control min-h-12"
              type="number"
              min={7}
              max={60}
              value={settings.bookingHorizonDays}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  bookingHorizonDays: Number(event.target.value)
                })
              }
            />
          </label>
          <label>
            <span className="field-label">{t.settings.minBookingLeadMinutes}</span>
            <input
              className="field-control min-h-12"
              type="number"
              min={0}
              max={1440}
              step={15}
              value={settings.minBookingLeadMinutes ?? 60}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  minBookingLeadMinutes: Number(event.target.value)
                })
              }
            />
          </label>
          <label>
            <span className="field-label">{t.settings.telegramChatId}</span>
            <input
              className="field-control min-h-12"
              value={settings.telegramChatId ?? ""}
              onChange={(event) =>
                setSettings({ ...settings, telegramChatId: event.target.value })
              }
            />
          </label>
          <label>
            <span className="field-label">{t.settings.googleCalendarId}</span>
            <input
              className="field-control min-h-12"
              value={settings.googleCalendarId ?? ""}
              onChange={(event) =>
                setSettings({ ...settings, googleCalendarId: event.target.value })
              }
            />
          </label>
        </div>

        <label className="mt-4 flex items-center gap-3 rounded-2xl bg-pearl p-4">
          <input
            type="checkbox"
            checked={settings.googleCalendarEnabled}
            onChange={(event) =>
              setSettings({
                ...settings,
                googleCalendarEnabled: event.target.checked
              })
            }
          />
          <span className="text-sm font-semibold">{t.settings.googleCalendarEnabled}</span>
        </label>

        <p className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">
          {t.settings.integrationWarning}
        </p>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {languageOptions.map((option) => (
            <label key={option.code}>
              <span className="field-label">
                {t.settings.doctorAbout} ({option.shortLabel})
              </span>
              <textarea
                className="field-control min-h-32"
                value={settings.aboutDoctor[option.code]}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    aboutDoctor: {
                      ...settings.aboutDoctor,
                      [option.code]: event.target.value
                    }
                  })
                }
              />
            </label>
          ))}
        </div>

        <ClientRulesSettings
          rules={resolveClientRules(settings)}
          onChange={(clientRules) => setSettings({ ...settings, clientRules })}
        />

        <section className="mt-6 rounded-3xl border border-champagne/60 bg-white p-4" data-testid="settings-privacy">
          <h2 className="text-lg font-semibold">{t.settings.privacySection}</h2>
          {backupsEncrypted !== null ? (
            <p
              className={`mt-3 rounded-2xl p-3 text-sm font-semibold ${
                backupsEncrypted ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
              data-testid="settings-backups-encryption"
            >
              {backupsEncrypted ? t.settings.backupsEncrypted : t.settings.backupsNotEncrypted}
            </p>
          ) : null}
          <Link
            href="/admin/audit"
            className="mt-3 inline-flex min-h-11 items-center rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
          >
            {t.clients.auditTitle}
          </Link>
        </section>

        {notice ? (
          <p className={`mt-4 rounded-2xl border p-3 text-sm font-semibold ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}>
            {notice.text}
          </p>
        ) : null}
        <button className="mt-5 min-h-12 rounded-2xl bg-ink px-6 py-3 text-sm font-semibold text-white">
          {t.settings.saveSettings}
        </button>
      </form>
    </AdminShell>
  );
}
