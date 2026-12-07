import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Reset Workspace Password",
  description:
    "Request a secure password reset email to regain access to your private AI Content Remover account and archive files.",
  path: "/forgot-password",
  robots: { index: false, follow: true },
});

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
