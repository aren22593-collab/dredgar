import { Award, HeartPulse, ShieldCheck, Sparkles } from "lucide-react";
import { type Language, translations } from "@/data/translations";
import type { PublicSettings } from "@/types/domain";
import { aboutStatsFor, resolveAboutSection } from "@/lib/settings/aboutSection";

type AboutDoctorProps = {
  language: Language;
  settings: PublicSettings;
  /** The page header already shows the title (the separate About me page). */
  showTitle?: boolean;
};

const statIcons = [Award, HeartPulse, ShieldCheck, Sparkles];

export default function AboutDoctor({ language, settings, showTitle = true }: AboutDoctorProps) {
  const t = translations[language].about;
  // Everything here is edited by the doctor in Settings -> "About me".
  const section = resolveAboutSection(settings);
  const title = section.title[language].trim();
  const body = section.body[language].trim();
  const note = section.note[language].trim();
  const stats = aboutStatsFor(section, language);

  return (
    <section id="about" className="section-shell scroll-mt-4">
      <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-stretch">
        <div className="rounded-2xl bg-ink p-7 text-white shadow-premium sm:p-9">
          {title && showTitle ? <p className="mb-5 text-sm font-semibold text-champagne">{title}</p> : null}
          <h2 className=" text-3xl font-semibold leading-tight sm:text-4xl">
            {settings.aboutDoctor?.[language] || t.lead}
          </h2>
          <div className="mt-8 h-px bg-white/16" />
          {body ? (
            <p className="mt-7 whitespace-pre-line text-base leading-7 text-white/72">{body}</p>
          ) : null}
          {note ? (
            <p className="mt-7 whitespace-pre-line rounded-2xl border border-white/14 bg-white/8 p-5 text-base leading-7 text-white/86">
              {note}
            </p>
          ) : null}
        </div>

        {stats.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {stats.map((stat, index) => {
            const Icon = statIcons[index % statIcons.length] ?? Sparkles;

            return (
              <div
                key={`${index}-${stat}`}
                className="group rounded-2xl border border-champagne/50 bg-premium-surface p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-premium"
              >
                <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-white transition group-hover:bg-clinic">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-2xl font-semibold leading-tight text-ink">
                  {stat}
                </p>
              </div>
            );
          })}
        </div>
        ) : null}
      </div>
    </section>
  );
}
