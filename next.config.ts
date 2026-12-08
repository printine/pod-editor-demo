import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  turbopack: { root: path.resolve(process.cwd()) },
  // Hide the Next.js dev tools badge; compile and runtime errors still show.
  devIndicators: false,
};

export default nextConfig;
