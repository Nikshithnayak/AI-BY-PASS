import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
} from "@/lib/seo";

const TITLE = "Privacy Policy & Data Cleanup";
const DESCRIPTION =
  "Learn how AI Content Remover isolates uploaded files, runs 48-hour Free and 30-day Pro auto-cleanup, stores hashed rate limits, and verifies UPI orders.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Privacy Policy", path: "/privacy-policy" },
      ]),
      {
        "@type": "WebPage",
        name: `${TITLE} | AI Content Remover`,
        url: `${siteUrl}/privacy-policy`,
        dateModified: ROUTE_LAST_MODIFIED.privacyPolicy,
        description: DESCRIPTION,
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
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Privacy Policy" }]} />
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                Privacy Policy
              </h1>
              <p className="text-xs text-slate-500">
                Last updated: December 1, 2026
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Information We Collect &amp; Google Sign-In Data
              </h2>
              <p>
                When you create an account on <strong>AI Content Remover</strong> (via email or
                optional Google Sign-In using <code className="font-mono-tabular">openid email profile</code>{" "}
                scopes), we collect only your name, email address, optional profile picture URL, and
                account authentication records. Passwords are stored as salted scrypt hashes, and
                HTTP-only session cookies (<code className="font-mono-tabular">acr_session</code>)
                are used solely to keep your private workspace signed in. We never request Google
                Fit, Gmail, Drive, or contact permissions, and Google user data is never sold,
                shared with advertisers, or used to train external AI models.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                2. Uploaded Media &amp; Metadata Reports
              </h2>
              <p>
                Images and videos you upload are stored in your private workspace storage solely to
                inspect EXIF/XMP/PNG/MP4 metadata, scrub personal tags, and render exports requested
                by you. Original and processed files are isolated to your workspace and served only
                via authenticated routes or short-lived signed URLs. You can delete individual assets
                in the <Link href="/library" className="font-semibold text-[#2563EB] hover:underline">Archive</Link>{" "}
                or wipe your workspace media at any time in{" "}
                <Link href="/settings" className="font-semibold text-[#2563EB] hover:underline">Settings</Link>.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                3. Quotas &amp; Billing (YouPI-PG, Razorpay &amp; Stripe)
              </h2>
              <p>
                Free accounts track daily UTC usage counts and optional Guest Sandbox sessions track
                per-IP trial limits cleanly. When upgrading to Starter or Pro Unlimited via{" "}
                <strong>YouPI-PG</strong>, <strong>Razorpay</strong>, or <strong>Stripe</strong>,
                payment checkout is handled directly by those gateways. AI Content Remover never
                collects or stores credit card numbers, bank passwords, or UPI PINs—we store only
                order IDs, payment session IDs, and subscription status verified via signed webhook
                signatures.
              </p>
            </section>

            <section className="space-y-1.5">
                <h2 className="font-display text-sm font-bold text-slate-900">
                4. Data Sharing &amp; 48-Hour Auto-Deletion
              </h2>
                <p>
                We do not sell or share your uploaded media or account records with third-party
                advertisers. Free accounts receive 50 MB of workspace storage and archived media is
                automatically deleted every 48 hours. Starter subscribers (₹89/mo · ~$0.96) receive
                150 MB and Pro subscribers (₹249/mo · ~$2.69) receive 250 MB of workspace storage
                with 1-month (30-day) automatic retention. Only one account is allowed per
                IP address or device (verified using salted cryptographic hashes), and you may
                manually clear your files at any time from Settings.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                5. Contact, Data Deletion &amp; Legal Links
              </h2>
              <p>
                For account deletion or privacy questions, contact{" "}
                <a
                  href="mailto:nikshithnayak6@gmail.com"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  nikshithnayak6@gmail.com
                </a>
                . Review our{" "}
                <Link href="/terms" className="font-semibold text-[#2563EB] hover:underline">
                  Terms of Service
                </Link>
                , inspect{" "}
                <Link href="/compare" className="font-semibold text-[#2563EB] hover:underline">
                  how cleaning works
                </Link>
                , or manage your subscription on the{" "}
                <Link href="/billing" className="font-semibold text-[#2563EB] hover:underline">
                  Plans &amp; Billing
                </Link>{" "}
                page.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
