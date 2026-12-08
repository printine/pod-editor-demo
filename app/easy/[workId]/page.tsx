import type { Metadata } from "next";
import { EasyCustomizer } from "@/components/EasyCustomizer";

/** A demo tool, not a landing page: keep it out of search results. */
export const metadata: Metadata = { title: "Semi-custom editor", robots: { index: false, follow: true } };

/**
 * /easy/{workId}
 * Semi-custom: the shopper changes only what the approved design allows.
 */
export default async function EasyPage({ params }: { params: Promise<{ workId: string }> }) {
  const { workId } = await params;
  return <EasyCustomizer workId={workId} />;
}
