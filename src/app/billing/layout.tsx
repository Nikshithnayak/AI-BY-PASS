import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Plans & Pricing — Free, $0.96 & $2.69",
  description:
    "Compare Free (3 images, 3 docs, 3 audio, 1 video/day), Starter ($0.96/mo with Gemini watermark remover), and Pro Unlimited ($2.69/mo) via Stripe billing.",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
