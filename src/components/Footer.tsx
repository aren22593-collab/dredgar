import { CalendarCheck2, Facebook, Instagram, Phone } from "lucide-react";
import ClinicAddressLink from "@/components/ClinicAddressLink";
import { type Language, translations } from "@/data/translations";
import type { PublicSettings } from "@/types/domain";

type FooterProps = {
  language: Language;
  settings: PublicSettings;
  onBookClick: () => void;
};

export default function Footer({ language, settings, onBookClick }: FooterProps) {
  const t = translations[language];

  return (
    <footer id="contact" className="border-t border-champagne/50 bg-ink px-4 py-10 text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-2xl font-semibold">{settings.clinic.name[language]}</p>
          <p className="mt-2 text-sm text-white/64">{t.footer.subtitle}</p>
          <ClinicAddressLink
            address={settings.clinic.address[language]}
            title={t.footer.openMap}
            className="mt-4 flex min-h-11 items-center gap-2 text-sm text-white/78 hover:text-white"
          />
          {settings.phone ? (
            <a href={`tel:${settings.phone}`} className="mt-2 flex items-center gap-2 text-sm text-white/78 hover:text-white">
              <Phone className="h-4 w-4" aria-hidden="true" />
              {settings.phone}
            </a>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onBookClick}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-porcelain"
          >
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            {t.common.book}
          </button>
          {settings.instagramUrl ? (
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/18 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <Instagram className="h-5 w-5" aria-hidden="true" />
              {t.common.instagram}
            </a>
          ) : null}
          {settings.clinic.facebookUrl ? (
            <a
              href={settings.clinic.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/18 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <Facebook className="h-5 w-5" aria-hidden="true" />
              Facebook
            </a>
          ) : null}
        </div>
      </div>
      <p className="mx-auto mt-8 flex max-w-6xl flex-wrap gap-x-4 gap-y-2 text-xs text-white/48">
        <span>
          © {new Date().getFullYear()} {settings.clinic.name[language]}. {t.footer.rights}
        </span>
        <a href="/privacy" className="underline underline-offset-2 hover:text-white" data-testid="footer-privacy">
          {t.footer.privacy}
        </a>
      </p>
    </footer>
  );
}
