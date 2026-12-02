import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Plans: Free, ₹89 Starter & ₹249 Pro",
  description:
    "Compare Free (50 MB, 48h auto-delete), Starter (₹89/mo: watermark remover & 4K boost), and Pro Unlimited (₹249/mo: unlimited runs and 250 MB storage).",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
