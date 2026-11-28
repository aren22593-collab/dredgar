"use client";

import Image from "next/image";
import type { Language } from "@/data/translations";
import { textIn } from "@/lib/blog/blog";
import type { BlogMedia } from "@/types/domain";

/** The photos and videos of a blog post, each with its caption under it. */
export default function BlogMediaView({ media, language }: { media: BlogMedia[]; language: Language }) {
  if (!media.length) return null;
  return (
    <div className="mt-10 grid gap-8" data-testid="blog-media">
      {media.map((item) => {
        const caption = textIn(item.caption, language);
        return (
          <figure key={item.id} className="min-w-0" data-testid={`blog-media-${item.kind}`}>
            {item.kind === "image" ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-champagne-glow shadow-soft">
                <Image src={item.src} alt={caption} fill unoptimized sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
              </div>
            ) : item.kind === "video" ? (
              <video
                src={item.src}
                controls
                playsInline
                preload="metadata"
                className="w-full rounded-2xl bg-ink shadow-soft"
              />
            ) : (
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink shadow-soft">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${item.src}`}
                  title={caption || "YouTube"}
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            )}
            {caption ? (
              <figcaption className="mt-3 whitespace-pre-line text-base leading-7 text-graphite/80">{caption}</figcaption>
            ) : null}
          </figure>
        );
      })}
    </div>
  );
}
