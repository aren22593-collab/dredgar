"use client";

import AdminHeader from "./AdminHeader";
import AdminMobileNav from "./AdminMobileNav";
import AdminPageTitle from "./AdminPageTitle";
import AdminSidebar from "./AdminSidebar";
import PendingRequests from "./PendingRequests";

export default function AdminShell({
  title,
  subtitle,
  ownPending = false,
  children
}: {
  title: string;
  subtitle?: string;
  /** The page shows the waiting requests itself (Bookings). */
  ownPending?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#F8F3EF] text-ink">
      <div className="lg:flex">
        <AdminSidebar />
        <div className="min-w-0 flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:gap-6 sm:px-6 sm:py-5 lg:px-8">
            {/* Phones: language, "Open site" and "Log out" are under "More" in the bottom bar. */}
            <div className="hidden lg:block">
              <AdminHeader />
            </div>
            <section className="rounded-3xl border border-champagne/60 bg-premium-surface px-5 py-3 shadow-premium sm:p-7">
              <AdminPageTitle title={title} subtitle={subtitle} />
            </section>
            {ownPending ? null : <PendingRequests />}
            {children}
          </div>
        </div>
      </div>
      <AdminMobileNav />
    </main>
  );
}
