"use client";

import { CalendarCheck2, Facebook, Images, Instagram, Phone, UserRound } from "lucide-react";
import Image from "next/image";
import { type Language, translations } from "@/data/translations";
import { instagramHandleFromUrl } from "@/lib/settings/clinicHandle";
import type { PublicSettings } from "@/types/domain";
import LanguageSwitcher from "./LanguageSwitcher";
import ClinicAddressLink from "./ClinicAddressLink";

type HeroProps = {
  language: Language;
  settings: PublicSettings;
  onBookClick: () => void;
  onLanguageChange: (language: Language) => void;
};

const menuButtonClass =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/26 bg-white/12 px-4 py-3 text-sm font-semibold text-white shadow-soft backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white/18";

const scrollToSection = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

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
    address: settings.clinic.address[language],
    handle: instagramHandleFromUrl(settings.instagramUrl)
  };

  return (
    <section className="relative min-h-[94svh] overflow-hidden bg-ink text-white">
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

      <div className="relative z-10 flex min-h-[94svh] items-end">
        <div className="mx-auto w-full max-w-6xl px-4 pb-14 pt-28 sm:px-6 lg:px-8 lg:pb-20">
          <div className="max-w-3xl animate-fade-up">
            <ClinicAddressLink
              address={clinic.address}
              title={t.footer.openMap}
              className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/22 bg-white/12 px-4 py-2 text-sm font-medium text-white/90 backdrop-blur-xl transition hover:bg-white/20"
            />
            <h1 className="text-5xl font-semibold leading-[0.98] text-white sm:text-6xl lg:text-7xl">
              {clinic.doctorName}
            </h1>
            {clinic.handle ? (
              <p className="mt-3 text-lg font-semibold text-white/86">{clinic.handle}</p>
            ) : null}
            <p className="mt-4 text-xl font-medium text-champagne sm:text-2xl">
              {clinic.specialization}
            </p>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/84 sm:text-lg">
              {t.hero.bio}
            </p>

            <div className="mt-8 flex max-w-xl flex-col gap-3">
              <button
                type="button"
                onClick={onBookClick}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-4 text-base font-semibold text-ink shadow-premium transition hover:-translate-y-0.5 hover:bg-porcelain"
              >
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                {t.common.book}
              </button>
              <div className="grid grid-cols-2 gap-3" data-testid="hero-menu">
                <button
                  type="button"
                  onClick={() => scrollToSection("about")}
                  className={menuButtonClass}
                >
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                  {t.common.aboutMe}
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("portfolio")}
                  className={menuButtonClass}
                >
                  <Images className="h-5 w-5" aria-hidden="true" />
                  {t.common.works}
                </button>
                {settings.instagramUrl ? (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={menuButtonClass}
                  >
                    <Instagram className="h-5 w-5" aria-hidden="true" />
                    {t.common.instagram}
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => scrollToSection("contact")}
                  className={menuButtonClass}
                >
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  {t.common.contact}
                </button>
                {settings.clinic.facebookUrl ? (
                  <a
                    href={settings.clinic.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={menuButtonClass}
                  >
                    <Facebook className="h-5 w-5" aria-hidden="true" />
                    Facebook
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
