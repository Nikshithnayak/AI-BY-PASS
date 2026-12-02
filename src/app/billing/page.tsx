import Link from "next/link";
import { StudioBar } from "@/components/StudioBar";
import { BillingView } from "@/components/BillingView";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
} from "@/lib/seo";

const BILLING_FAQS = [
  {
    question: "What payment gateways are supported for Starter and Pro plans?",
    answer:
      "You can subscribe via YouPI-PG (0% fee Indian UPI via GPay, PhonePe, Paytm, or BHIM), Razorpay (UPI and Indian cards), or Stripe (international Visa, Mastercard, and American Express).",
  },
  {
    question: "How does storage retention differ between Free, Starter, and Pro?",
    answer:
      "Free accounts include 50 MB workspace storage with automatic cleanup every 48 hours. Starter (₹89 / ~$0.96/mo) includes 150 MB storage and Pro Unlimited (₹249 / ~$2.69/mo) includes 250 MB storage with 30-day archive retention.",
  },
  {
    question: "Which features require Starter or Pro instead of Free?",
    answer:
      "Visible Gemini & corner video watermark removal, HD 2× image upscaling, HD/4K 60fps video boost, Bearer REST API keys, and larger 15–50 file ZIP batch exports unlock on Starter and Pro.",
  },
];

export default function BillingPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Plans & Billing", path: "/billing" },
      ]),
      {
        "@type": "WebPage",
        name: "Plans & Billing | AI Content Remover",
        url: `${siteUrl}/billing`,
        dateModified: ROUTE_LAST_MODIFIED.billing,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "ItemList",
        name: "AI Content Remover Subscription Tiers",
        itemListElement: [
          {
            "@type": "Offer",
            position: 1,
            name: "Free Trial Plan",
            price: "0",
            priceCurrency: "USD",
            url: `${siteUrl}/billing`,
            description: "2 images, 2 docs, 2 audio, and 1 video per UTC day with 50 MB / 48h retention.",
            offeredBy: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
          },
          {
            "@type": "Offer",
            position: 2,
            name: "Starter Creator Plan (₹89/mo)",
            price: "0.96",
            priceCurrency: "USD",
            url: `${siteUrl}/billing`,
            description:
              "20 images, 10 videos, 20 audio, 20 docs/mo plus corner watermark remover, HD/4K boost, 150 MB, and API keys.",
            offeredBy: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
          },
          {
            "@type": "Offer",
            position: 3,
            name: "Pro Unlimited Plan (₹249/mo)",
            price: "2.69",
            priceCurrency: "USD",
            url: `${siteUrl}/billing`,
            description:
              "Unlimited media cleaning, corner watermark removal, 4K 60fps video boost, 250 MB storage, and 50-file ZIP batch export.",
            offeredBy: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: BILLING_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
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

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Plans & Billing" }]} />

        <header>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Plans &amp; Billing (YouPI-PG 0% Fee UPI, Razorpay &amp; Stripe)
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">
            Start free with 2 images, 1 video, 2 audio tracks, and 2 documents per UTC day (50 MB
            workspace · 48h auto-delete). Unlock Visible Gemini &amp; Video Corner Watermark
            Removal, HD 2× Image Upscaling, 4K 60fps Video Boost, and REST API keys with Starter
            (₹89 / ~$0.96/mo) or Pro Unlimited (₹249 / ~$2.69/mo).
          </p>
        </header>

        <BillingView />

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Accepted Payment Gateways &amp; Plan Policy
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <h3 className="font-semibold text-slate-900">Indian UPI (YouPI-PG &amp; Razorpay)</h3>
              <p className="mt-1 leading-relaxed text-slate-600">
                Pay via any UPI app (GPay, PhonePe, Paytm, BHIM) with YouPI-PG 0% merchant fee or
                via Razorpay UPI and Indian cards. Subscriptions activate immediately after payment
                confirmation.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Global Cards (Stripe)</h3>
              <p className="mt-1 leading-relaxed text-slate-600">
                International Visa, Mastercard, American Express, and wallet payments are supported
                via Stripe Checkout for global creators and developer teams.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Workspace Storage &amp; Auto-Delete</h3>
              <p className="mt-1 leading-relaxed text-slate-600">
                Free workspaces retain processed artifacts for 48 hours up to 50 MB. Starter
                includes 150 MB storage and Pro includes 250 MB storage with 30-day archive
                retention.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-sm font-bold text-slate-900">Billing FAQ</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {BILLING_FAQS.map((faq) => (
              <div key={faq.question} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <h3 className="font-semibold text-slate-900">{faq.question}</h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[11px] text-slate-500">
          <Link href="/" className="hover:text-slate-800 hover:underline">
            Studio Workbench
          </Link>
          <span>·</span>
          <Link href="/compare" className="hover:text-slate-800 hover:underline">
            Compare Tools
          </Link>
          <span>·</span>
          <Link href="/developers" className="hover:text-slate-800 hover:underline">
            Developer REST API
          </Link>
          <span>·</span>
          <Link href="/guides" className="hover:text-slate-800 hover:underline">
            Technical Guides
          </Link>
          <span>·</span>
          <Link href="/privacy-policy" className="hover:text-slate-800 hover:underline">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link href="/terms" className="hover:text-slate-800 hover:underline">
            Terms of Service
          </Link>
        </footer>
      </main>
    </div>
  );
}
