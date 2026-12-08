import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Printine Editor SDK",
  description: "Let shoppers design their own print-on-demand products with @printine/pod-editor.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
