"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

interface BillingSummary {
  plan: "FREE" | "PRO";
  status: string;
  provider: string | null;
  currentPeriodEnd: string | null;
  isPro: boolean;
  priceUsdCents: number;
  quota: {
    dateKey: string;
    resetsAt: string;
    imageUsed: number;
    imageLimit: number;
    videoUsed: number;
    videoLimit: number;
    documentUsed: number;
    documentLimit: number;
    audioUsed?: number;
    audioLimit?: number;
    imageRemaining: number | null;
    videoRemaining: number | null;
    documentRemaining: number | null;
    audioRemaining?: number | null;
  };
  gateways: {
    youpiEnabled: boolean;
    youpiPaymentMethod: "UPI" | "MANUAL_UPI";
    youpiAmount: string;
    youpiCurrency: string;
  };
}

interface AuthMeResponse {
  authenticated: boolean;
  user: { id: string; email: string; name: string } | null;
  billing: BillingSummary | null;
  freeLimits: { images: number; videos: number; documents?: number; audio?: number };
}

interface PendingCheckout {
  paymentId: string;
  orderId: string;
  amount: string;
  currency: string;
  status: string;
  checkoutUrl: string;
}

function BillingContent() {
  const searchParams = useSearchParams();
  const checkoutState = searchParams.get("checkout");
  const providerParam = searchParams.get("provider");
  const paymentIdParam =
    searchParams.get("payment_id") || searchParams.get("paymentId");

  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"checkout" | "verify" | null>(null);
  const [pendingSession, setPendingSession] = useState<PendingCheckout | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      const json = (await res.json()) as AuthMeResponse;
      setMe(json);
    } catch {
      setError("Failed to load account billing status.");
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyPayment = useCallback(
    async (paymentId?: string) => {
      setBusyAction("verify");
      setError(null);
      try {
        const res = await fetch("/api/v1/billing/youpi/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(paymentId ? { paymentId } : {}),
        });
        const json = await res.json();
        if (!res.ok) {
          setNotice(
            json?.error?.message ||
              "Payment is still pending verification on YouPI-PG."
          );
          return;
        }
        setNotice("YouPI-PG payment confirmed! Pro Unlimited is now active.");
        setPendingSession(null);
        window.dispatchEvent(new Event("amb:refresh-bar"));
        await loadStatus();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not verify YouPI-PG payment."
        );
      } finally {
        setBusyAction(null);
      }
    },
    [loadStatus]
  );

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (
      checkoutState === "return" ||
      (providerParam === "youpi-pg" && paymentIdParam)
    ) {
      void verifyPayment(paymentIdParam || undefined);
    } else if (checkoutState === "canceled") {
      setNotice("Checkout was canceled. Your account remains on the Free tier.");
    }
  }, [checkoutState, providerParam, paymentIdParam, verifyPayment]);

  async function startYoupiCheckout() {
    setBusyAction("checkout");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "youpi-pg" }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not start YouPI-PG checkout");
      }
      setPendingSession(json as PendingCheckout);
      if (json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "YouPI-PG checkout error");
    } finally {
      setBusyAction(null);
    }
  }

  const billing = me?.billing;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
          Plans &amp; Billing (YouPI-PG UPI)
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Free tier covers 2 images, 1 video, 2 audio tracks, and 2 documents (PDF/DOCX/PPTX) per
          UTC day. Upgrade for $1/month via self-hosted YouPI-PG UPI for unlimited daily exports.
        </p>
      </div>

      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 shadow-xs">
          Loading subscription status...
        </div>
      ) : !me?.authenticated || !billing ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <p className="font-display text-sm font-bold text-slate-900">
            Sign in to view usage or subscribe via UPI
          </p>
          <p className="mt-1 text-slate-500">
            Free accounts include {me?.freeLimits.images ?? 2} images,{" "}
            {me?.freeLimits.documents ?? 2} documents, and{" "}
            {me?.freeLimits.videos ?? 1} video per day with 50 MB storage (48h
            auto-delete). Upgrade to Pro ($1/mo) for 250 MB storage, 1-month data
            retention, priority queue, and unlimited cleaning.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/login?next=/billing"
              className="rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Sign In
            </Link>
            <Link
              href="/register?next=/billing"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Current Quota & Status */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Current Plan
              </p>
              <p className="font-display mt-1 flex items-center gap-2 text-lg font-bold text-slate-900">
                <span>{billing.isPro ? "Pro ($1/mo)" : "Free Tier"}</span>
                {billing.isPro ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    ACTIVE
                  </span>
                ) : null}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">{me.user?.email}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Images ({billing.quota.dateKey})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.imageUsed} / Unlimited`
                  : `${billing.quota.imageUsed} / ${billing.quota.imageLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Scrubs, conversions &amp; HD boost
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Videos ({billing.quota.dateKey})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.videoUsed} / Unlimited`
                  : `${billing.quota.videoUsed} / ${billing.quota.videoLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                FFmpeg SEI scrubs &amp; 4K 60fps
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Audio ({billing.quota.dateKey})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.audioUsed ?? 0} / Unlimited`
                  : `${billing.quota.audioUsed ?? 0} / ${billing.quota.audioLimit ?? 2}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                MP3, WAV, M4A, OGG &amp; FLAC
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Docs ({billing.quota.dateKey})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.documentUsed ?? 0} / Unlimited`
                  : `${billing.quota.documentUsed ?? 0} / ${billing.quota.documentLimit ?? 2}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                PDF, DOCX resumes &amp; PPTX decks
              </p>
            </div>
          </div>

          {/* Plans Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Free Studio Account
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Ideal for occasional checks and light cleaning.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  $0
                  <span className="text-xs font-medium text-slate-500"> / day</span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Up to 2 image scrubs/exports per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Up to 1 video render/remux per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Up to 2 audio AI scrubs/exports per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Up to 2 document/resume/PPTX scrubs per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Unlimited metadata &amp; C2PA inspections
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    50 MB workspace storage · auto-deleted every 48 hours
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Max 50 MB per upload · up to 3 files per batch/ZIP
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    One account per IP address or device
                  </li>
                </ul>
              </div>
              <Link
                href="/"
                className="mt-6 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Open Workbench
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border-2 border-[#2563EB] bg-white p-6 shadow-sm">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display flex items-center gap-1.5 text-base font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    Pro Unlimited
                  </h2>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    YouPI-PG · 0% Fee UPI
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Unlocks unlimited cleaning, 250 MB storage, 1-month data retention &amp; priority queue via UPI.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  $1
                  <span className="text-xs font-medium text-slate-500">
                    {" "}
                    / month ({billing.gateways.youpiCurrency} {billing.gateways.youpiAmount})
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    250 MB workspace storage (5× Free tier)
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    1-month (30-day) automatic archive data storage
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Unlimited daily image, video, audio &amp; document AI removals
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    HD Image Enhance + 4K 60fps Video Boost quality restoration
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Larger uploads: up to 250 MB videos &amp; 100 MB images/docs
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Priority processing queue (skip standard wait line)
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Bulk batch processing &amp; ZIP exports (up to 50 files at once)
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                    Full AI Deep Clean, Watermark Scrubbing &amp; ATS Document Cleaner
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                    Direct-to-bank UPI QR &amp; HMAC webhook verification
                  </li>
                </ul>
              </div>

              {billing.isPro ? (
                <div className="mt-6 space-y-2">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                    Pro active via YouPI-PG
                    {billing.currentPeriodEnd
                      ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                      : ""}
                  </div>
                </div>
              ) : (
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    disabled={busyAction !== null || !billing.gateways.youpiEnabled}
                    onClick={startYoupiCheckout}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "checkout" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {billing.gateways.youpiEnabled
                        ? `Pay ${billing.gateways.youpiCurrency} ${billing.gateways.youpiAmount} via YouPI-PG UPI`
                        : "YouPI-PG (Configure env variables)"}
                    </span>
                  </button>

                  {pendingSession ? (
                    <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-slate-700">
                      <p className="font-semibold text-slate-900">
                        Pending YouPI-PG Order: {pendingSession.orderId}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={pendingSession.checkoutUrl}
                          className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 font-semibold text-[#2563EB] ring-1 ring-blue-200 hover:bg-blue-50"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open UPI Checkout
                        </a>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void verifyPayment(pendingSession.paymentId)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {busyAction === "verify" ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          Check Payment Status
                        </button>
                      </div>
                    </div>
                  ) : billing.gateways.youpiEnabled ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void verifyPayment()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {busyAction === "verify" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Verify Last UPI Payment
                    </button>
                  ) : null}

                  {!billing.gateways.youpiEnabled ? (
                    <p className="text-[11px] leading-relaxed text-amber-700">
                      Set <code className="font-mono-tabular">YOUPI_API_URL</code>,{" "}
                      <code className="font-mono-tabular">YOUPI_MERCHANT_ID</code>,{" "}
                      <code className="font-mono-tabular">YOUPI_MERCHANT_KEY</code>, and{" "}
                      <code className="font-mono-tabular">YOUPI_WEBHOOK_SECRET</code> in
                      server environment variables to enable live YouPI-PG UPI checkout.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <footer className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[11px] text-slate-500">
        <Link href="/privacy-policy" className="hover:text-slate-800 hover:underline">
          Privacy Policy
        </Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-slate-800 hover:underline">
          Terms of Service
        </Link>
      </footer>
    </main>
  );
}

export default function BillingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />
      <Suspense fallback={<div className="flex-1" />}>
        <BillingContent />
      </Suspense>
    </div>
  );
}
