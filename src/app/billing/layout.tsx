import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free 50 MB vs Pro $1/mo Plans (250 MB & 1-Month Storage)",
  description:
    "Compare Free (50 MB, 48h auto-delete) and Pro ($1/mo UPI: 250 MB, 1-month retention, priority queue & unlimited scrubs).",
  alternates: { canonical: "/billing" },
};

export default function BillingLayout({ children }: { children: ReactNode }) {
  return children;
}
