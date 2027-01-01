"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { languageOptions, type Language } from "@/data/translations";
import { useLanguage } from "@/lib/i18n/useLanguage";
import { defaultAboutSection } from "@/lib/settings/aboutSection";
import type { AboutSection, LocalizedText } from "@/types/domain";

/**
 * Settings -> "About me": everything the site shows in that section, in
 * every language: the title, the main text, the second text, the note and
 * the highlights (add, remove, reorder). Saved with the rest of Settings.
 */

const labels: Record<
  Language,
  {
    section: string;
    hint: string;
    language: string;
    title: string;
    lead: string;
    body: string;
    note: string;
    emptyHidden: string;
    stats: string;
    statsHint: string;
    addStat: string;
    removeStat: string;
    up: string;
    down: string;
    reset: string;
    resetConfirm: string;
  }
> = {
  hy: {
    section: "«Իմ մասին» բաժինը կայքում",
    hint: "Այստեղ փոխում եք այն ամենը, ինչ երևում է կայքի «Իմ մասին» բաժնում։ Լրացրեք յուրաքանչյուր լեզվի համար, հետո սեղմեք «Պահպանել»։",
    language: "Լեզու",
    title: "Վերնագիր",
    lead: "Գլխավոր տեքստ",
    body: "Երկրորդ տեքստ",
    note: "Նշում (առանձին շրջանակում)",
    emptyHidden: "Դատարկ թողնելու դեպքում կայքում չի երևա։",
    stats: "Կարճ առանձնահատկություններ (քարտեր)",
    statsHint: "Օրինակ՝ «15+ տարի փորձ»։ Կարող եք ավելացնել, ջնջել և տեղափոխել։",
    addStat: "Ավելացնել",
    removeStat: "Ջնջել",
    up: "Վերև",
    down: "Ներքև",
    reset: "Վերադարձնել սկզբնական տեքստերը",
    resetConfirm: "Վերադարձնե՞լ «Իմ մասին» բաժնի սկզբնական տեքստերը բոլոր լեզուներով։"
  },
  ru: {
    section: "Раздел «Обо мне» на сайте",
    hint: "Здесь меняется всё, что видно в разделе «Обо мне» на сайте. Заполните для каждого языка и нажмите «Сохранить».",
    language: "Язык",
    title: "Заголовок",
    lead: "Главный текст",
    body: "Второй текст",
    note: "Примечание (в отдельной рамке)",
    emptyHidden: "Если оставить пустым, на сайте не показывается.",
    stats: "Короткие преимущества (карточки)",
    statsHint: "Например, «15+ лет опыта». Можно добавлять, удалять и менять порядок.",
    addStat: "Добавить",
    removeStat: "Удалить",
    up: "Выше",
    down: "Ниже",
    reset: "Вернуть исходные тексты",
    resetConfirm: "Вернуть исходные тексты раздела «Обо мне» на всех языках?"
  },
  en: {
    section: "\"About me\" section on the site",
    hint: "Everything shown in the site's \"About me\" section is edited here. Fill it in for each language, then press Save.",
    language: "Language",
    title: "Title",
    lead: "Main text",
    body: "Second text",
    note: "Note (in its own frame)",
    emptyHidden: "Left empty, it is not shown on the site.",
    stats: "Short highlights (cards)",
    statsHint: "For example, \"15+ years of experience\". Add, remove and reorder them.",
    addStat: "Add",
    removeStat: "Remove",
    up: "Up",
    down: "Down",
    reset: "Restore the original texts",
    resetConfirm: "Restore the original \"About me\" texts in all languages?"
  }
};

const emptyText = (): LocalizedText => ({ hy: "", ru: "", en: "" });

export default function AboutSectionSettings({
  section,
  lead,
  onChange,
  onLeadChange
}: {
  section: AboutSection;
  /** The main text (Settings.aboutDoctor). */
  lead: LocalizedText;
  onChange: (section: AboutSection) => void;
  onLeadChange: (lead: LocalizedText) => void;
}) {
  const { language: adminLanguage } = useLanguage();
  const l = labels[adminLanguage];
  const [language, setLanguage] = useState<Language>(adminLanguage);

  const setText = (field: "title" | "body" | "note", value: string) =>
    onChange({ ...section, [field]: { ...section[field], [language]: value } });

  const setStat = (index: number, value: string) =>
    onChange({
      ...section,
      stats: section.stats.map((stat, i) => (i === index ? { ...stat, [language]: value } : stat))
    });

  const moveStat = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= section.stats.length) return;
    const stats = [...section.stats];
    [stats[index], stats[target]] = [stats[target], stats[index]];
    onChange({ ...section, stats });
  };

  return (
    <section className="mt-6 rounded-3xl border border-champagne/60 bg-white p-4" data-testid="settings-about">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{l.section}</h2>
          <p className="mt-1 text-sm text-graphite/65">{l.hint}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(l.resetConfirm)) {
              onChange(defaultAboutSection());
            }
          }}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 text-sm font-semibold text-ink"
          data-testid="settings-about-reset"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {l.reset}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="tablist" aria-label={l.language}>
        {languageOptions.map((option) => (
          <button
            key={option.code}
            type="button"
            role="tab"
            aria-selected={language === option.code}
            onClick={() => setLanguage(option.code)}
            className={`min-h-10 rounded-2xl border px-4 text-sm font-semibold ${
              language === option.code ? "border-ink bg-ink text-white" : "border-champagne/70 bg-pearl text-ink"
            }`}
            data-testid={`settings-about-lang-${option.code}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4">
        <label className="block">
          <span className="field-label">{l.title}</span>
          <input
            className="field-control"
            value={section.title[language]}
            maxLength={120}
            onChange={(event) => setText("title", event.target.value)}
            data-testid="settings-about-title"
          />
        </label>
        <label className="block">
          <span className="field-label">{l.lead}</span>
          <textarea
            className="field-control min-h-28"
            value={lead[language]}
            onChange={(event) => onLeadChange({ ...lead, [language]: event.target.value })}
            data-testid="settings-about-lead"
          />
        </label>
        <label className="block">
          <span className="field-label">{l.body}</span>
          <textarea
            className="field-control min-h-28"
            value={section.body[language]}
            maxLength={2000}
            onChange={(event) => setText("body", event.target.value)}
            data-testid="settings-about-body"
          />
          <span className="mt-1 block text-xs text-graphite/55">{l.emptyHidden}</span>
        </label>
        <label className="block">
          <span className="field-label">{l.note}</span>
          <textarea
            className="field-control min-h-20"
            value={section.note[language]}
            maxLength={1000}
            onChange={(event) => setText("note", event.target.value)}
            data-testid="settings-about-note"
          />
          <span className="mt-1 block text-xs text-graphite/55">{l.emptyHidden}</span>
        </label>

        <div>
          <p className="field-label">{l.stats}</p>
          <p className="-mt-1 mb-2 text-xs text-graphite/60">{l.statsHint}</p>
          <div className="grid gap-2">
            {section.stats.map((stat, index) => (
              <div key={index} className="flex min-w-0 items-center gap-2" data-testid={`settings-about-stat-${index}`}>
                <input
                  className="field-control min-w-0 flex-1"
                  value={stat[language]}
                  maxLength={120}
                  onChange={(event) => setStat(index, event.target.value)}
                  data-testid={`settings-about-stat-input-${index}`}
                />
                <button
                  type="button"
                  onClick={() => moveStat(index, -1)}
                  disabled={index === 0}
                  aria-label={l.up}
                  title={l.up}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-champagne/70 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => moveStat(index, 1)}
                  disabled={index === section.stats.length - 1}
                  aria-label={l.down}
                  title={l.down}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-champagne/70 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...section, stats: section.stats.filter((_, i) => i !== index) })}
                  aria-label={l.removeStat}
                  title={l.removeStat}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700"
                  data-testid={`settings-about-stat-remove-${index}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          {section.stats.length < 12 ? (
            <button
              type="button"
              onClick={() => onChange({ ...section, stats: [...section.stats, emptyText()] })}
              className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-2xl border border-champagne/70 bg-pearl px-3 text-sm font-semibold text-ink"
              data-testid="settings-about-stat-add"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {l.addStat}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
