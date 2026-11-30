"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, PlayCircle } from "lucide-react";
import { type Language, translations } from "@/data/translations";
import { coverOf, excerpt, textIn } from "@/lib/blog/blog";
import { formatDate } from "@/lib/i18n/formatDate";
import type { PublicBlogPost } from "@/lib/blog/useBlogPosts";

/** The blog's post cards (cover photo or video mark, date, title, start of the text). Used on the home page and on /blog. */
export default function BlogCards({
  posts,
  language,
  headingLevel = 2
}: {
  posts: PublicBlogPost[];
  language: Language;
  /** h2 on /blog, h3 under the home page's "Blog" heading. */
  headingLevel?: 2 | 3;
}) {
  const t = translations[language];
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => {
        const title = textIn(post.title, language);
        const cover = coverOf(post);
        const hasVideo = (post.media ?? []).some((item) => item.kind !== "image");
        return (
          <Link
            key={post.id}
            href={`/blog/${post.id}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-champagne/50 bg-white shadow-soft transition hover:-translate-y-1 hover:shadow-premium"
            data-testid={`blog-card-${post.id}`}
          >
            {cover ? (
              <div className="relative aspect-[4/3] bg-champagne-glow">
                <Image src={cover} alt={title} fill unoptimized sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                {hasVideo ? (
                  <PlayCircle className="absolute bottom-3 right-3 h-9 w-9 text-white drop-shadow" aria-hidden="true" />
                ) : null}
              </div>
            ) : hasVideo ? (
              <div className="flex aspect-[4/3] items-center justify-center bg-ink text-white">
                <PlayCircle className="h-14 w-14" aria-hidden="true" />
              </div>
            ) : null}
            <div className="flex flex-1 flex-col p-5">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-graphite/55">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDate(post.date, language)}
              </p>
              <Heading className="mt-2 text-xl font-semibold leading-snug text-ink">{title}</Heading>
              <p className="mt-2 flex-1 text-sm leading-6 text-graphite/75">{excerpt(textIn(post.body, language))}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink">
                {t.blog.readMore}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
