"use client";

import { CalendarCheck2, Images, Instagram, Newspaper, Phone, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type Language, translations } from "@/data/translations";
import type { PublicSettings } from "@/types/domain";
import LanguageSwitcher from "./LanguageSwitcher";
import ClinicAddressLink from "./ClinicAddressLink";

type HeroProps = {
  language: Language;
  settings: PublicSettings;
  onBookClick: () => void;
  onLanguageChange: (language: Language) => void;
};

// Small square buttons in one row: on a phone the doctor's face stays visible above them.
const menuButtonClass =
  "flex min-h-[3.75rem] flex-auto flex-col items-center justify-center gap-1 rounded-2xl border border-white/24 bg-white/12 px-2 py-2 text-white shadow-soft backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white/20 sm:min-h-16 sm:gap-1.5";
const menuIconClass = "h-5 w-5 shrink-0";
const menuLabelClass =
  "whitespace-nowrap text-center text-[10.5px] font-semibold leading-tight sm:text-xs";

export default function Hero({
  language,
  settings,
  onBookClick,
  onLanguageChange
}: HeroProps) {
  const t = translations[language];
  const clinic = {
    name: settings.clinic.name[language],
    doctorName: settings.clinic.doctorName[language],
    specialization: settings.clinic.specialization[language],
    address: settings.clinic.address[language]
  };

  return (
    <section className="relative min-h-svh overflow-hidden bg-ink text-white">
      <Image
        src="/images/doctor.jpg"
        alt={clinic.doctorName}
        fill
        priority
        unoptimized
        sizes="100vw"
        className="absolute inset-0 h-full w-full object-cover object-[52%_top]"
      />
      <div className="absolute inset-0 bg-hero-shade" />
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-4 sm:px-6 lg:px-10">
        <div className="rounded-full border border-white/20 bg-white/12 px-4 py-2 text-sm font-semibold shadow-soft backdrop-blur-xl">
          {clinic.name}
        </div>
        <LanguageSwitcher
          language={language}
          onLanguageChange={onLanguageChange}
        />
      </div>

      <div className="relative z-10 flex min-h-svh items-end">
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 pt-28 sm:px-6 sm:pb-14 lg:px-8 lg:pb-20">
          <div className="max-w-3xl animate-fade-up">
            <h1 className="text-4xl font-semibold leading-[0.98] text-white sm:text-6xl lg:text-7xl">
              {clinic.doctorName}
            </h1>
            <p className="mt-2 text-lg font-medium text-champagne sm:mt-4 sm:text-2xl">
              {clinic.specialization}
            </p>
            {/* Name, specialization, the doctor's sentence and the address (a tap opens the map), on every screen. */}
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/86 sm:mt-5 sm:text-lg sm:leading-7" data-testid="hero-bio">
              {t.hero.bio}
            </p>
            <ClinicAddressLink
              address={clinic.address}
              title={t.footer.openMap}
              className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full border border-white/22 bg-white/12 px-4 py-2 text-sm font-medium text-white/90 backdrop-blur-xl transition hover:bg-white/20 sm:mt-4"
            />

            <div className="mt-5 flex max-w-xl flex-col gap-3 sm:mt-8">
              <button
                type="button"
                onClick={onBookClick}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-base font-semibold text-ink shadow-premium transition hover:-translate-y-0.5 hover:bg-porcelain sm:py-4"
                data-testid="hero-book"
              >
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                {t.common.book}
              </button>
              {/* Each button opens its own page (or Instagram / a call), not a part of this page. */}
              <nav className="flex gap-1.5 sm:gap-2" data-testid="hero-menu" aria-label={clinic.name}>
                <Link href="/about" className={menuButtonClass} data-testid="hero-about">
                  <UserRound className={menuIconClass} aria-hidden="true" />
                  <span className={menuLabelClass}>{t.common.aboutMe}</span>
                </Link>
                <Link href="/works" className={menuButtonClass} data-testid="hero-works">
                  <Images className={menuIconClass} aria-hidden="true" />
                  <span className={menuLabelClass}>{t.common.works}</span>
                </Link>
                <Link href="/blog" className={menuButtonClass} data-testid="hero-blog">
                  <Newspaper className={menuIconClass} aria-hidden="true" />
                  <span className={menuLabelClass}>{t.common.blog}</span>
                </Link>
                {settings.instagramUrl ? (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={menuButtonClass}
                    data-testid="hero-instagram"
                  >
                    <Instagram className={menuIconClass} aria-hidden="true" />
                    <span className={menuLabelClass}>{t.common.instagram}</span>
                  </a>
                ) : null}
                <a
                  href={settings.phone ? `tel:${settings.phone}` : "#contact"}
                  className={menuButtonClass}
                  data-testid="hero-contact"
                >
                  <Phone className={menuIconClass} aria-hidden="true" />
                  <span className={menuLabelClass}>{t.common.contact}</span>
                </a>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
