import type { MetadataRoute } from "next";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "AI Remover",
    description: SITE_TAGLINE,
    start_url: "/",
    display: "standalone",
    background_color: "#F4F6F9",
    theme_color: "#2563EB",
    icons: [
      {
        src: "/logo-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
