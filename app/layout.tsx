import type { Metadata } from "next";
import { headers } from "next/headers";
import { originFromHeaders } from "@/lib/printine";
import "./globals.css";

const BRAND = "Printine Editor SDK";
const TITLE = `${BRAND} – Product Designer for Print-on-Demand Stores`;
const DESCRIPTION = "Let shoppers design their own print-on-demand products. An open-source example of @printine/pod-editor with Full Custom and semi-custom personalization.";
/** Shorter, more inviting wording for link previews. */
const SHARE_TITLE = `Let shoppers design their own print-on-demand products | ${BRAND}`;
const KEYWORDS = ["print on demand", "product designer", "product customizer", "product personalization", "Printine", "@printine/pod-editor"];

/**
 * Absolute URLs (Open Graph image, canonical) are built from the address the
 * site is opened at, so no domain is hard-coded. The image itself comes from
 * app/opengraph-image.jpg; icons from app/favicon.ico, icon.svg and apple-icon.png.
 */
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(originFromHeaders(await headers())),
    title: { default: TITLE, template: `%s · ${BRAND}` },
    description: DESCRIPTION,
    keywords: KEYWORDS,
    applicationName: BRAND,
    openGraph: { type: "website", siteName: BRAND, title: SHARE_TITLE, description: DESCRIPTION },
    twitter: { card: "summary_large_image", title: SHARE_TITLE, description: DESCRIPTION },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
