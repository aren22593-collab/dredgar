import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site/seo";

/** /robots.txt: the public site is open to search engines; the admin and the API are not. */
export default function robots(): MetadataRoute.Robots {
  const url = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: `${url}/sitemap.xml`,
    host: url
  };
}
