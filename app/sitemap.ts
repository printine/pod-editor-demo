import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { originFromHeaders } from "@/lib/printine";

/** /sitemap.xml: only the home page; the demo editors are not meant to be indexed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [{ url: `${originFromHeaders(await headers())}/`, changeFrequency: "monthly", priority: 1 }];
}
