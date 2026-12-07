import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Choose New Studio Password",
  description:
    "Set a new password for your AI Content Remover workspace account using your single-use verification recovery token.",
  path: "/reset-password",
  robots: { index: false, follow: true },
});

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
