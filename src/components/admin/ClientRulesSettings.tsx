"use client";

import { useLanguage } from "@/lib/i18n/useLanguage";
import type { ClientRules } from "@/types/domain";

type NumberKey = {
  [Key in keyof ClientRules]: ClientRules[Key] extends number ? Key : never;
}[keyof ClientRules];

/** The "Clients" part of the settings: segment thresholds, VIP / blacklist rules, discounts. */
export default function ClientRulesSettings({
  rules,
  onChange
}: {
  rules: ClientRules;
  onChange: (rules: ClientRules) => void;
}) {
  const { t } = useLanguage();

  const numberField = (key: NumberKey, label: string, min: number, max: number, hint?: string) => (
    <label key={key}>
      <span className="field-label">{label}</span>
      <input
        className="field-control min-h-12"
        type="number"
        min={min}
        max={max}
        value={rules[key]}
        data-testid={`client-rules-${key}`}
        onChange={(event) => onChange({ ...rules, [key]: Number(event.target.value) })}
      />
      {hint ? <span className="mt-1 block text-xs text-graphite/60">{hint}</span> : null}
    </label>
  );

  const toggle = (key: "vipAuto" | "blacklistAuto", label: string) => (
    <label className="flex items-center gap-3 rounded-2xl bg-pearl p-4 sm:col-span-2 lg:col-span-3">
      <input
        type="checkbox"
        checked={rules[key]}
        data-testid={`client-rules-${key}`}
        onChange={(event) => onChange({ ...rules, [key]: event.target.checked })}
      />
      <span className="text-sm font-semibold">{label}</span>
    </label>
  );

  return (
    <section className="mt-6 rounded-3xl border border-champagne/60 bg-white p-4" data-testid="client-rules">
      <h2 className="text-lg font-semibold">{t.settings.clientRulesTitle}</h2>
      <p className="mt-1 text-sm text-graphite/70">{t.settings.clientRulesHint}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {numberField("newClientDays", t.settings.newClientDays, 1, 365)}
        {numberField("activeDays", t.settings.activeDays, 1, 1000)}
        {numberField("lostDays", t.settings.lostDays, 2, 3000)}
        {toggle("vipAuto", t.settings.vipAuto)}
        {numberField("vipMinVisits", t.settings.vipMinVisits, 0, 1000, t.settings.zeroDisables)}
        {numberField("vipMinSpent", t.settings.vipMinSpent, 0, 1_000_000_000, t.settings.zeroDisables)}
        {numberField("vipDiscountPercent", t.settings.vipDiscountPercent, 0, 100)}
        {toggle("blacklistAuto", t.settings.blacklistAuto)}
        {numberField("blacklistNoShows", t.settings.blacklistNoShows, 0, 100, t.settings.zeroDisables)}
      </div>
      <h3 className="mt-5 text-base font-semibold">{t.settings.birthdayTitle}</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {numberField("birthdayDiscountPercent", t.settings.birthdayDiscountPercent, 0, 100)}
        {numberField("birthdayDiscountDays", t.settings.birthdayDiscountDays, 1, 90)}
        {numberField("retentionYears", t.settings.retentionYears, 1, 50, t.settings.retentionHint)}
      </div>
    </section>
  );
}
