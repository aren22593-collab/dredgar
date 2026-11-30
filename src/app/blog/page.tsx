"use client";

import BlogCards from "@/components/BlogCards";
import SitePage from "@/components/SitePage";
import { translations } from "@/data/translations";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";
import { useBlogPosts } from "@/lib/blog/useBlogPosts";

/** The doctor's blog: published posts, newest first. */
export default function BlogPage() {
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData } = usePublicSiteData();
  const posts = useBlogPosts();
  const t = translations[language];

  return (
    <SitePage
      language={language}
      settings={siteData.settings}
      title={t.blog.title}
      subtitle={t.blog.subtitle}
      onLanguageChange={setLanguage}
    >
      <section className="section-shell pt-8 lg:pt-12" data-testid="blog-list">
        {posts === null ? (
          <div className="min-h-[40vh]" />
        ) : posts.length === 0 ? (
          <p className="rounded-2xl border border-champagne/60 bg-white/80 p-6 text-graphite/70">{t.blog.empty}</p>
        ) : (
          <BlogCards posts={posts} language={language} />
        )}
      </section>
    </SitePage>
  );
}
