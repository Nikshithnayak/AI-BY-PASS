import type { Metadata } from "next";
import Link from "next/link";
import { Code2, Mail, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { buildBreadcrumbListJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const TITLE = "Contact & Support Information";
const DESCRIPTION =
  "Reach AI Content Remover support for billing, account deletion, security disclosures, and REST API questions directly via email or official GitHub channels.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
};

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
        dateModified: "2026-12-02",
        description: DESCRIPTION,
        mainEntity: {
          "@type": "Organization",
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
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Direct Maintainer Contact</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Contact AI Content Remover
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Questions about UPI/Razorpay/Stripe subscriptions, workspace data deletion, security
            disclosures, or REST API keys go directly to the maintainer.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Mail className="h-4 w-4 text-[#2563EB]" />
                Support &amp; Billing Email
              </div>
              <p className="mt-2">
                <a
                  href="mailto:nikshithnayak6@gmail.com"
                  className="font-mono-tabular font-semibold text-[#2563EB] hover:underline"
                >
                  nikshithnayak6@gmail.com
                </a>
              </p>
              <p className="mt-1.5 text-slate-500">
                Include your account email and UPI/Razorpay/Stripe order ID for billing inquiries.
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

          <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-[11px] leading-relaxed text-amber-900">
            [Business location &amp; support hours placeholder — add official mailing city/country
            and response SLA hours here if applicable]
          </p>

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
