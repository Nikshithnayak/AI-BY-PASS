import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "Terms of Service & Fair Usage";
const DESCRIPTION =
  "Read the Terms of Service covering honest metadata cleaning scope, Free 50 MB and Pro 250 MB storage quotas, and Stripe billing rules.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/terms",
});

export default function TermsOfServicePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Terms of Service", path: "/terms" },
      ]),
      {
        "@type": "WebPage",
        name: `${TITLE} | AI Content Remover`,
        url: `${siteUrl}/terms`,
        dateModified: toIsoDateTime(ROUTE_LAST_MODIFIED.terms),
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudioBar />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 p-4 sm:p-6">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Terms of Service" }]} />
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
                Last updated: December 1, 2026
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Service Scope &amp; Honest Disclosures
              </h2>
              <p>
                <strong>AI Content Remover</strong> provides digital image and video inspection,
                metadata stripping, resizing, format conversion, and encoding utilities. Modifying or
                stripping metadata can invalidate existing C2PA Content Credentials; the workbench
                explicitly discloses provenance changes before export. We do not fabricate hardware
                attestations or guarantee evading third-party platform detection models.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                2. Accounts &amp; Usage Quotas
              </h2>
              <p>
                Free accounts include up to 3 image scrubs/exports, 3 document cleans, 3 audio
                cleans, and 1 video render per UTC day, 50 MB of workspace storage, and automatic
                deletion every 48 hours (excluding AI Enhance &amp; Visible Watermark Removal).
                Starter subscribers ($0.96/mo) receive 20 images, 10 videos, 20 docs, 20 audio
                tracks/mo, 150 MB storage &amp; AI enhancers. Pro subscribers ($2.69/mo)
                receive 250 MB of workspace storage, 1-month (30-day) retention, priority queue
                processing, and unlimited usage. Only one account may be created per IP address or
                device.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                3. Subscriptions &amp; Payments (Stripe)
              </h2>
              <p>
                Starter ($0.96/mo) and Pro Unlimited ($2.69/mo) activate for a 30-day
                period upon confirmed payment through <strong>Stripe</strong>. Access activates
                automatically once payment is confirmed by the Stripe webhook or server-side session
                verification on{" "}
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
                , explore our{" "}
                <Link href="/guides" className="font-semibold text-[#2563EB] hover:underline">
                  Technical Guides
                </Link>
                , or review{" "}
                <Link href="/#compare-approaches" className="font-semibold text-[#2563EB] hover:underline">
                  tool comparisons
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
