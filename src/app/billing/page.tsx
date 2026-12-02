import Link from "next/link";
import { StudioBar } from "@/components/StudioBar";
import { BillingView } from "@/components/BillingView";

export default function BillingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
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

        <footer className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[11px] text-slate-500">
          <Link href="/" className="hover:text-slate-800 hover:underline">
            Studio Workbench
          </Link>
          <span>·</span>
          <Link href="/developers" className="hover:text-slate-800 hover:underline">
            Developer REST API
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
