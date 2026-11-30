import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Plans & Pricing — Free 50 MB vs Pro $1/mo (250 MB & 1-Month Storage)",
  description:
    "Compare Free (50 MB storage, 48h auto-delete) and Pro ($1/mo via UPI: 250 MB storage, 1-month data retention, priority queue, unlimited image/video/document cleaning).",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
