import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { originFromHeaders } from "@/lib/printine";

/** /robots.txt: pages may be crawled (the editors carry noindex), API routes may not. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = originFromHeaders(await headers());
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${origin}/sitemap.xml`,
  };
}
