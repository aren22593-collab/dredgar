"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import BlogCards from "@/components/BlogCards";
import Hero from "@/components/Hero";
import { translations } from "@/data/translations";
import { useBlogPosts } from "@/lib/blog/useBlogPosts";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { useDocumentTitle } from "@/lib/site/useDocumentTitle";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";

/**
 * The home page: the first screen (the doctor, "Book" - its own page, /book -
 * and the buttons to About me, Works, Blog, Instagram and a call) and, below
 * it, the doctor's blog: the posts with photos, videos and texts he adds in the admin.
 */
export default function HomePage() {
  // Remembered per browser; Armenian by default.
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData } = usePublicSiteData();
  const router = useRouter();
  const posts = useBlogPosts();
  const t = translations[language];

  const clinicProfile = siteData.settings.clinic;
  // Same wording as the search-result title (seo.ts), in the visitor's language.
  const titleTail = { hy: " Երևանում | Առցանց գրանցում", ru: " в Ереване | Онлайн-запись", en: " in Yerevan | Online booking" }[language];
  useDocumentTitle(
    clinicProfile ? `${clinicProfile.name[language]} — ${clinicProfile.specialization[language]}${titleTail}` : ""
  );

  // Old links to the booking part of this page (/#services, /#booking) open the booking page.
  useEffect(() => {
    if (window.location.hash === "#services" || window.location.hash === "#booking") {
      router.replace("/book");
    }
  }, [router]);

  return (
    <main className="relative overflow-x-clip">
      <Hero
        language={language}
        settings={siteData.settings}
        onBookClick={() => router.push("/book")}
        onLanguageChange={setLanguage}
      />
      <section className="section-shell" id="blog" data-testid="home-blog">
        <div className="mb-7 max-w-2xl">
          <p className="text-sm font-semibold text-sage">{t.blog.title}</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">{t.blog.subtitle}</h2>
        </div>
        {posts === null ? (
          <div className="min-h-[30vh]" />
        ) : posts.length === 0 ? (
          <p className="rounded-2xl border border-champagne/60 bg-white/80 p-6 text-graphite/70" data-testid="home-blog-empty">
            {t.blog.empty}
          </p>
        ) : (
          <BlogCards posts={posts} language={language} headingLevel={3} />
        )}
      </section>
    </main>
  );
}
