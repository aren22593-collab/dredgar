"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, MoreHorizontal, X } from "lucide-react";
import { adminNavItems } from "./AdminSidebar";
import { adminFetch, redirectToLogin } from "@/lib/admin/adminFetch";
import { usePendingBookings } from "@/lib/admin/bookingUpdates";
import { useLanguage } from "@/lib/i18n/useLanguage";

/** Always in the bottom bar on phones; everything else is under "More". */
const mainHrefs = ["/admin/calendar", "/admin/bookings", "/admin/clients", "/admin/services"];

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * Phones and tablets: one short row (the four screens used most + "More"),
 * so the page keeps most of the screen. "More" opens the other screens, the
 * language, "Open site" and "Log out".
 */
export default function AdminMobileNav() {
  const pathname = usePathname();
  const { language, languageOptions, setLanguage, t } = useLanguage();
  const [moreOpen, setMoreOpen] = useState(false);
  // New website requests waiting for an answer: a badge on "Bookings".
  const pendingCount = usePendingBookings().length;
  const [openedOn, setOpenedOn] = useState(pathname);

  // Going to another screen closes the sheet.
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    if (moreOpen) setMoreOpen(false);
  }

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const mainItems = adminNavItems.filter((item) => mainHrefs.includes(item.href));
  const moreItems = adminNavItems.filter((item) => !mainHrefs.includes(item.href));
  const moreActive = moreItems.some((item) => isActive(pathname, item.href));

  const logout = async () => {
    await adminFetch("/api/admin/logout", { method: "POST" });
    redirectToLogin();
  };

  const tabClass = (active: boolean) =>
    `relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] font-semibold transition ${
      active ? "bg-ink text-white" : "text-graphite/70"
    }`;

  return (
    <>
      {moreOpen ? (
        <div
          className="fixed inset-0 z-30 bg-ink/30 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {moreOpen ? (
        <div
          className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-2 rounded-3xl border border-champagne/70 bg-porcelain p-3 shadow-premium lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.more}
          data-testid="admin-more-sheet"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="flex rounded-2xl bg-pearl p-1">
              {languageOptions.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  onClick={() => setLanguage(option.code)}
                  className={`min-h-10 rounded-xl px-3 text-xs font-semibold transition ${
                    language === option.code ? "bg-ink text-white shadow-sm" : "text-graphite/70"
                  }`}
                >
                  {option.shortLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-ink shadow-sm"
              aria-label={t.common.close}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {moreItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 text-xs font-semibold ${
                    active ? "border-ink bg-ink text-white" : "border-champagne/60 bg-white text-ink"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="max-w-full truncate">{t.nav[item.key]}</span>
                </Link>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-champagne/70 bg-white px-3 text-sm font-semibold text-ink"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {t.nav.openSite}
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-3 text-sm font-semibold text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t.nav.logout}
            </button>
          </div>
        </div>
      ) : null}

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-champagne/70 bg-porcelain/96 px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-2 shadow-[0_-16px_40px_rgba(32,28,26,0.12)] backdrop-blur-xl lg:hidden"
        data-testid="admin-mobile-nav"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 gap-1">
          {mainItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={tabClass(isActive(pathname, item.href))}
                aria-label={t.nav[item.key]}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.key === "bookings" && pendingCount ? (
                  <span className="absolute left-1/2 top-0.5 ml-2 min-w-5 rounded-full bg-amber-600 px-1 text-center text-[11px] leading-5 text-white">
                    {pendingCount}
                  </span>
                ) : null}
                <span className="max-w-full truncate">{t.nav[item.key]}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            className={tabClass(moreActive || moreOpen)}
            aria-expanded={moreOpen}
            data-testid="admin-more"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span className="max-w-full truncate">{t.nav.more}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
