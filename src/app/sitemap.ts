import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { appRepository } from "@/lib/repositories/appRepository";
import { PUBLIC_PATHS, siteUrl } from "@/lib/site/seo";

/** /sitemap.xml: the public pages and every published blog post, read on each request. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const url = siteUrl();
  const pages: MetadataRoute.Sitemap = PUBLIC_PATHS.map((path) => ({
    url: `${url}${path === "/" ? "/" : path}`,
    changeFrequency: path === "/book" ? "daily" : "weekly",
    priority: path === "/" ? 1 : path === "/book" ? 0.9 : 0.6
  }));
  try {
    const data = await appRepository.getData();
    const posts = (data.blogPosts ?? [])
      .filter((post) => post.published)
      .map((post) => ({
        url: `${url}/blog/${encodeURIComponent(post.id)}`,
        lastModified: post.updatedAt || post.date,
        changeFrequency: "monthly" as const,
        priority: 0.5
      }));
    return [...pages, ...posts];
  } catch {
    return pages;
  }
}
