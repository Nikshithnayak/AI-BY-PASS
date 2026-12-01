import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free, Starter (₹89 / ~$0.96) & Pro Unlimited (₹249 / ~$2.69) Plans",
  description:
    "Compare Free (50 MB, 48h auto-delete), Starter (₹89 · ~$0.96/mo: 20 images, 10 videos, Watermark Remover & 4K Boost), and Pro Unlimited (₹249 · ~$2.69/mo: unlimited runs, 250 MB, 30-day archive).",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
