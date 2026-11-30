"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useDocumentTitle } from "@/lib/site/useDocumentTitle";
import { ArrowLeft, CalendarCheck2 } from "lucide-react";
import { type Language, translations } from "@/data/translations";
import type { PublicSettings } from "@/types/domain";
import Footer from "./Footer";
import LanguageSwitcher from "./LanguageSwitcher";

/**
 * The frame of the separate pages (About me, Works, Blog): a dark header with
 * the way back to the home page and the language switch, the page, the footer
 * and, on a phone, the "Book" button at the bottom.
 */
export default function SitePage({
  language,
  settings,
  title,
  subtitle,
  backHref = "/",
  backLabel,
  onLanguageChange,
  showBookBar = true,
  children
}: {
  language: Language;
  settings: PublicSettings;
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  onLanguageChange: (language: Language) => void;
  /** The phone's bottom "Book" bar (not on the booking page itself). */
  showBookBar?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const t = translations[language];
  const clinicName = settings.clinic.name[language];

  useDocumentTitle(title && clinicName ? `${title} — ${clinicName}` : title || clinicName);

  const goToBooking = () => {
    router.push("/book");
  };

  return (
    <main className={`relative min-h-screen overflow-x-clip bg-porcelain ${showBookBar ? "pb-28 md:pb-0" : ""}`} lang={language}>
      <header className="bg-ink text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/12 px-4 py-2 text-sm font-semibold shadow-soft backdrop-blur-xl transition hover:bg-white/20"
            data-testid="page-back"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel ?? t.common.home}
          </Link>
          <LanguageSwitcher language={language} onLanguageChange={onLanguageChange} />
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
          {subtitle ? <p className="text-sm font-semibold text-champagne">{subtitle}</p> : null}
          <h1 className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
        </div>
      </header>

      {children}

      <Footer language={language} settings={settings} onBookClick={goToBooking} />

      {showBookBar ? (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-champagne/60 bg-porcelain/94 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_36px_rgba(32,28,26,0.12)] backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={goToBooking}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-sm font-semibold text-white shadow-premium transition active:scale-[0.99]"
        >
          <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
          {t.common.book}
        </button>
      </div>
      ) : null}
    </main>
  );
}
