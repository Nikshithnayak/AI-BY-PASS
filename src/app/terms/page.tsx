import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms for Ai Media Bypass covering Free 50 MB (48h delete) and Pro 250 MB (1-month) accounts and acceptable use.",
  alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 p-4 sm:p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                Terms of Service
              </h1>
              <p className="text-xs text-slate-500">
                Last updated: November 30, 2026
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Service Scope &amp; Honest Disclosures
              </h2>
              <p>
                <strong>Ai Media Bypass</strong> provides digital image and video inspection,
                metadata stripping, resizing, format conversion, and encoding utilities. Modifying or
                stripping metadata can invalidate existing C2PA Content Credentials; the workbench
                explicitly discloses provenance changes before export. We do not fabricate hardware
                attestations or guarantee bypassing third-party platform detection models.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                2. Accounts &amp; Usage Quotas
              </h2>
              <p>
                Free accounts include up to 2 image scrubs/exports, 2 document cleans, and 1 video
                render per UTC day, 50 MB of workspace storage, and automatic deletion of archived
                media every 48 hours. Pro subscribers ($1/mo via YouPI-PG) receive 250 MB of
                workspace storage, 1-month (30-day) retention, priority queue processing, and
                unlimited daily usage. Only one account may be created per IP address or device.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                3. Pro Subscriptions &amp; UPI Payments (YouPI-PG)
              </h2>
              <p>
                Pro Unlimited access removes daily image and video limits for a 30-day period upon
                confirmed payment through <strong>YouPI-PG</strong> (priced at $1/month USD or the
                configured INR equivalent shown at checkout). Pro access activates once payment is
                reconciled/confirmed by the payment gateway webhook or server-side verification on{" "}
                <Link href="/billing" className="font-semibold text-[#2563EB] hover:underline">
                  Plans &amp; Billing
                </Link>
                .
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                4. Acceptable Use
              </h2>
              <p>
                You agree to upload only media you have the legal right to process and not to use
                the service for unlawful distribution, automated abuse, or attempts to bypass server
                access controls or payment verification.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                5. Availability &amp; Liability
              </h2>
              <p>
                The service is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
                basis. Always retain backups of original media before scrubbing or deleting assets.
                For details on data handling, please read our{" "}
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
