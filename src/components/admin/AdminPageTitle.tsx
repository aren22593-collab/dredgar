"use client";

import { useLanguage } from "@/lib/i18n/useLanguage";

export default function AdminPageTitle({
  title,
  subtitle
}: {
  title: string;
  subtitle?: string;
}) {
  const { t } = useLanguage();

  return (
    <div>
      <p className="hidden text-sm font-semibold text-sage sm:block">{t.common.admin}</p>
      <h1 className="text-2xl font-semibold tracking-normal text-ink sm:mt-2 sm:text-4xl">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-2 hidden max-w-3xl text-sm leading-6 text-graphite/70 sm:block">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}
