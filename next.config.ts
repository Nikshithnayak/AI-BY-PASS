import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: [
    "sharp",
    "archiver",
    "bcryptjs",
    "exifr",
    "pdf-lib",
    "jszip",
    "fast-xml-parser",
    "unpdf",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
