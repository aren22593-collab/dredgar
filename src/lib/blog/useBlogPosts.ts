"use client";

import { useEffect, useState } from "react";
import type { BlogPost } from "@/types/domain";

export type PublicBlogPost = Pick<BlogPost, "id" | "title" | "body" | "imageUrl" | "media" | "date">;

/** Published posts from /api/blog; null while loading. */
export function useBlogPosts() {
  const [posts, setPosts] = useState<PublicBlogPost[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/blog")
      .then((response) => response.json())
      .then((data: { posts?: PublicBlogPost[] }) => {
        if (active) setPosts(Array.isArray(data?.posts) ? data.posts : []);
      })
      .catch(() => {
        if (active) setPosts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return posts;
}
