"use client";

import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { fillPolicyText, privacyPolicy } from "@/data/privacyPolicy";
import { useSiteSettings } from "@/lib/settings/useSiteSettings";
import { languageOptions } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import ClinicAddressLink from "@/components/ClinicAddressLink";

/** The paragraph with every mention of the clinic address turned into a Google Maps link. */
const withAddressLinks = (paragraph: string, address: string | undefined) =>
  address?.trim() && paragraph.includes(address)
    ? paragraph.split(address).flatMap((part, index) =>
        index === 0
          ? [part]
          : [
              <ClinicAddressLink key={index} address={address} withIcon={false} className="font-semibold text-ink" />,
              part
            ]
      )
    : paragraph;

/** Privacy policy in the site language (the same remembered choice as the landing page). */
export default function PrivacyPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const settings = useSiteSettings();
  // The clinic's name, address and phone come from Settings.
  const text = fillPolicyText(privacyPolicy[language], {
    name: settings?.clinic.name[language] ?? "…",
    address: settings?.clinic.address[language] ?? "…",
    phone: settings?.phone ?? "…",
    retentionYears: settings?.retentionYears
  });

  return (
    <main className="min-h-screen overflow-x-clip bg-porcelain px-4 py-8 text-ink sm:px-6 lg:px-8" lang={language}>
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-4 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {text.back}
          </Link>
          <div className="flex rounded-full border border-champagne/70 bg-white p-1" role="group">
            {languageOptions.map((option) => (
              <button
                key={option.code}
                type="button"
                onClick={() => setLanguage(option.code)}
                aria-pressed={option.code === language}
                className={`rounded-full px-3 py-2 text-xs font-semibold ${
                  option.code === language ? "bg-ink text-white" : "text-graphite"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <article className="mt-6 min-w-0 rounded-3xl border border-champagne/60 bg-white p-5 shadow-soft [overflow-wrap:anywhere] sm:p-8" data-testid="privacy-policy">
          <h1 className="flex min-w-0 items-center gap-3 text-2xl font-semibold sm:text-3xl">
            <ShieldCheck className="h-7 w-7 shrink-0 text-sage" aria-hidden="true" />
            {text.title}
          </h1>
          <p className="mt-2 text-sm text-graphite/65">{text.updated}</p>
          <p
            className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800"
            data-testid="privacy-draft-notice"
          >
            {text.draftNotice}
          </p>
          {text.sections.map((section) => (
            <section key={section.title} className="mt-6">
              <h2 className="text-lg font-semibold">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="mt-2 text-sm leading-6 text-graphite/85">
                  {withAddressLinks(paragraph, settings?.clinic.address[language])}
                </p>
              ))}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
