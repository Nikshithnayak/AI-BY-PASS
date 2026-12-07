import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Plans & Pricing — Free to $2.69",
  description:
    "Compare Free daily quotas, $0.96/mo Starter with Gemini watermark cleanup, and $2.69/mo Pro Unlimited billed securely via Stripe.",
  path: "/billing",
});

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
