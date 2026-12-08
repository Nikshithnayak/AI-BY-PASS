import type { Metadata } from "next";
import Link from "next/link";
import { Code2, Mail } from "lucide-react";
import { SafeEmailLink } from "@/components/SafeEmailLink";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "Contact & Maintainer Support";
const DESCRIPTION =
  "Contact AI Content Remover support for Stripe billing questions, manual workspace deletion, security reports, and REST API limits.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/contact",
});

export default function ContactPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Contact", path: "/contact" },
      ]),
      {
        "@type": "ContactPage",
        name: `${TITLE} | AI Content Remover`,
        url: `${siteUrl}/contact`,
        dateModified: toIsoDateTime(ROUTE_LAST_MODIFIED.contact),
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: {
          "@type": "Organization",
          "@id": `${siteUrl}/#organization`,
          name: SITE_NAME,
          url: siteUrl,
          email: "nikshithnayak6@gmail.com",
          sameAs: ["https://github.com/Nikshithnayak"],
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: "nikshithnayak6@gmail.com",
            availableLanguage: ["English"],
          },
        },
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

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-4 sm:p-6 sm:py-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">Direct Maintainer Support</p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Contact AI Content Remover
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Questions about Stripe subscriptions, workspace data deletion, security
            disclosures, or REST API keys go directly to the maintainer.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Mail className="h-4 w-4 text-[#2563EB]" />
                Support &amp; Billing Email
              </div>
              <p className="mt-2">
                <SafeEmailLink className="font-mono-tabular font-semibold text-[#2563EB] hover:underline" />
              </p>
              <p className="mt-1.5 text-slate-500">
                Include your account email and Stripe session or charge details for billing checks.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Code2 className="h-4 w-4 text-[#2563EB]" />
                Engineering &amp; Security
              </div>
              <p className="mt-2">
                <a
                  href="https://github.com/Nikshithnayak"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  github.com/Nikshithnayak
                </a>
              </p>
              <p className="mt-1.5 text-slate-500">
                Maintained by{" "}
                <Link href="/authors/nikshith-nayak" className="font-semibold hover:underline">
                  Nikshith Nayak
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-2">
            <div>
              <h2 className="font-display font-bold text-slate-900">Account &amp; Workspace Removal</h2>
              <p className="mt-1 leading-relaxed">
                Free workspaces delete uploaded files and exports every 48 hours automatically. You
                can also delete items right away inside your workspace library or account settings.
                For immediate manual removal, email us from your sign-in address and we will wipe
                your account record cleanly.
              </p>
            </div>
            <div>
              <h2 className="font-display font-bold text-slate-900">Security &amp; API Help</h2>
              <p className="mt-1 leading-relaxed">
                Security researchers can read{" "}
                <a
                  href="/.well-known/security.txt"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  /.well-known/security.txt
                </a>{" "}
                before sending a report. Developers can check quota rules and endpoint examples in
                the{" "}
                <Link href="/developers" className="font-semibold text-[#2563EB] hover:underline">
                  REST API Guide
                </Link>{" "}
                anytime.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-2">
            <div>
              <h2 className="font-display font-bold text-slate-900">Stripe Billing &amp; Plan Questions</h2>
              <p className="mt-1 leading-relaxed">
                Paid upgrades run through Stripe Checkout ($0.96 Starter and $2.69 Pro Unlimited).
                If a card charge or checkout redirect needs review, email your account address and
                Stripe receipt ID. We reply promptly to verify quotas or adjust subscriptions.
              </p>
            </div>
            <div>
              <h2 className="font-display font-bold text-slate-900">Bug Reports &amp; Format Support</h2>
              <p className="mt-1 leading-relaxed">
                Found an unparsed PNG text chunk, new camera maker tag, or unusual MP4 atom? Send a
                short note with the file type and inspected tag name. We add new deterministic
                scrubbing rules to Sharp and FFmpeg workflows quickly.
              </p>
            </div>
          </div>

          <nav
            aria-label="Helpful links"
            className="mt-6 flex flex-wrap gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600"
          >
            <Link href="/about" className="font-medium hover:text-[#2563EB] hover:underline">
              About Us
            </Link>
            <Link href="/billing" className="font-medium hover:text-[#2563EB] hover:underline">
              Plans &amp; Billing
            </Link>
            <Link href="/developers" className="font-medium hover:text-[#2563EB] hover:underline">
              Developer REST API
            </Link>
            <Link href="/privacy-policy" className="font-medium hover:text-[#2563EB] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="font-medium hover:text-[#2563EB] hover:underline">
              Terms of Service
            </Link>
          </nav>
        </section>
      </main>
    </div>
  );
}
