"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import BlogMediaView from "@/components/BlogMediaView";
import SitePage from "@/components/SitePage";
import { translations } from "@/data/translations";
import { textIn } from "@/lib/blog/blog";
import { formatDate } from "@/lib/i18n/formatDate";
import { useStoredLanguage } from "@/lib/i18n/languageStore";
import { usePublicSiteData } from "@/lib/site/usePublicSiteData";
import { useBlogPosts } from "@/lib/blog/useBlogPosts";

/** One blog post. */
export default function BlogPostPage() {
  const params = useParams<{ postId: string }>();
  const [language, setLanguage] = useStoredLanguage("dr_edgar_site_language");
  const { siteData } = usePublicSiteData();
  const posts = useBlogPosts();
  const t = translations[language];
  const post = posts?.find((item) => item.id === params.postId);
  const title = post ? textIn(post.title, language) : posts === null ? "" : t.blog.notFound;

  return (
    <SitePage
      language={language}
      settings={siteData.settings}
      title={title}
      subtitle={post ? formatDate(post.date, language) : t.blog.title}
      backHref="/blog"
      backLabel={t.blog.backToBlog}
      onLanguageChange={setLanguage}
    >
      <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14" data-testid="blog-post">
        {post ? (
          <>
            {post.imageUrl ? (
              <div className="relative mb-8 aspect-[4/3] overflow-hidden rounded-2xl bg-champagne-glow shadow-soft">
                <Image src={post.imageUrl} alt={title} fill unoptimized sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
              </div>
            ) : null}
            <div className="whitespace-pre-line text-lg leading-8 text-graphite">{textIn(post.body, language)}</div>
            <BlogMediaView media={post.media ?? []} language={language} />
          </>
        ) : posts === null ? (
          <div className="min-h-[40vh]" />
        ) : (
          <p className="text-graphite/70">{t.blog.notFound}</p>
        )}
      </article>
    </SitePage>
  );
}
