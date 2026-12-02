import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Plans: Free, Starter ($0.96/mo) & Pro ($2.69/mo)",
  description:
    "Compare Free (50 MB, 48h auto-delete), Starter ($0.96/mo: watermark remover & 4K boost), and Pro Unlimited ($2.69/mo: unlimited runs and 250 MB storage) with instant Stripe billing.",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
