import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Sign In to Studio Workspace",
  description:
    "Sign in to your private AI Content Remover workspace to inspect files, manage quotas, and download cleaned exports.",
  path: "/login",
  robots: { index: false, follow: true },
});

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
