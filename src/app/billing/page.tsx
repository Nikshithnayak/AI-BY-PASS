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
  XCircle,
  Zap,
} from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

interface BillingSummary {
  plan: "FREE" | "STARTER" | "PRO";
  status: string;
  provider: string | null;
  currentPeriodEnd: string | null;
  isPaid: boolean;
  isPro: boolean;
  priceUsdCents: number;
  capabilities?: {
    aiEnhance: boolean;
    video4k: boolean;
    watermarkRemover: boolean;
    priorityQueue: boolean;
  };
  quota: {
    periodType?: "DAILY" | "MONTHLY" | "UNLIMITED";
    dateKey: string;
    monthKey?: string;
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
  tiers?: {
    starter: {
      plan: "STARTER";
      name: string;
      inr: string;
      usdApprox: string;
      storageMb: number;
      retentionDays: number;
      limits: {
        images: number;
        videos: number;
        documents: number;
        audio: number;
      };
    };
    pro: {
      plan: "PRO";
      name: string;
      inr: string;
      usdApprox: string;
      storageMb: number;
      retentionDays: number;
    };
  };
  gateways: {
    youpiEnabled: boolean;
    youpiPaymentMethod: "UPI" | "MANUAL_UPI";
    youpiAmount: string;
    youpiStarterAmount?: string;
    youpiProAmount?: string;
    youpiCurrency: string;
    stripeEnabled?: boolean;
    stripeStarterUsd?: string;
    stripeProUsd?: string;
    razorpayEnabled?: boolean;
    razorpayKeyId?: string | null;
    razorpayStarterAmount?: string;
    razorpayProAmount?: string;
  };
}

function loadRazorpaySdk(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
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
  const stripeSessionParam = searchParams.get("session_id");

  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"STARTER" | "PRO" | "verify" | null>(null);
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
        setNotice(
          json?.plan === "STARTER"
            ? "YouPI-PG payment confirmed! Starter Creator is now active."
            : "YouPI-PG payment confirmed! Your paid plan is now active."
        );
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
    if (providerParam === "stripe" && stripeSessionParam) {
      setBusyAction("verify");
      fetch("/api/v1/billing/stripe/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: stripeSessionParam }),
      })
        .then(async (r) => {
          const j = await r.json();
          if (r.ok && j.activated) {
            setNotice(`Stripe payment verified! ${j.plan} plan is now active.`);
            window.dispatchEvent(new Event("amb:refresh-bar"));
            await loadStatus();
          } else {
            setNotice(j?.error?.message || "Stripe payment verification pending.");
          }
        })
        .catch(() => setError("Failed to confirm Stripe checkout session."))
        .finally(() => setBusyAction(null));
      return;
    }
    if (
      checkoutState === "return" ||
      (providerParam === "youpi-pg" && paymentIdParam)
    ) {
      void verifyPayment(paymentIdParam || undefined);
    } else if (checkoutState === "canceled") {
      setNotice("Checkout was canceled. Your current plan remains active.");
    }
  }, [checkoutState, providerParam, paymentIdParam, stripeSessionParam, verifyPayment, loadStatus]);

  async function startCheckout(
    plan: "STARTER" | "PRO",
    provider: "youpi-pg" | "stripe" | "razorpay"
  ) {
    setBusyAction(plan);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, plan }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || `Could not start ${provider} checkout`);
      }

      if (provider === "razorpay") {
        const sdkReady = await loadRazorpaySdk();
        const Rzp = (window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }).Razorpay;
        if (!sdkReady || !Rzp) {
          throw new Error("Could not load Razorpay checkout popup script.");
        }
        const rz = new Rzp({
          key: json.razorpayKeyId,
          amount: Number(json.amountPaise),
          currency: json.currency || "INR",
          name: "AI Content Remover",
          description: `${plan} Monthly Plan`,
          order_id: json.orderId,
          prefill: {
            name: json.userName || "",
            email: json.userEmail || "",
          },
          handler: async (rsp: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            setBusyAction("verify");
            try {
              const confirmRes = await fetch("/api/v1/billing/razorpay/confirm", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  paymentId: json.paymentId,
                  razorpayPaymentId: rsp.razorpay_payment_id,
                  razorpayOrderId: rsp.razorpay_order_id,
                  razorpaySignature: rsp.razorpay_signature,
                }),
              });
              const confirmJson = await confirmRes.json();
              if (!confirmRes.ok) {
                throw new Error(confirmJson?.error?.message || "Razorpay verification failed");
              }
              setNotice(`Razorpay payment confirmed! ${confirmJson.plan} plan is now active.`);
              window.dispatchEvent(new Event("amb:refresh-bar"));
              await loadStatus();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Razorpay confirmation error");
            } finally {
              setBusyAction(null);
            }
          },
        });
        rz.open();
        setBusyAction(null);
        return;
      }

      if (provider === "youpi-pg") {
        setPendingSession(json as PendingCheckout);
      }
      if (json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout error");
    } finally {
      setBusyAction(null);
    }
  }

  const billing = me?.billing;
  const starterAmount =
    billing?.tiers?.starter.inr ?? billing?.gateways.youpiStarterAmount ?? "89.00";
  const starterUsd = billing?.tiers?.starter.usdApprox ?? "0.96";
  const proAmount =
    billing?.tiers?.pro.inr ?? billing?.gateways.youpiProAmount ?? billing?.gateways.youpiAmount ?? "249.00";
  const proUsd = billing?.tiers?.pro.usdApprox ?? "2.69";
  const periodTag =
    billing?.quota.periodType === "MONTHLY"
      ? billing.quota.monthKey || billing.quota.dateKey
      : billing?.quota.dateKey || "UTC";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
          Plans &amp; Billing (YouPI-PG 0% Fee UPI)
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Start free with 2 images, 1 video, 2 audio, and 2 docs/day (50 MB / 48h). Unlock Visible
          Gemini &amp; Video Watermark Removal + HD/4K AI Enhancement with Starter (₹89 / ~$0.96/mo)
          or Pro Unlimited (₹249 / ~$2.69/mo).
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
            {me?.freeLimits.documents ?? 2} documents, {me?.freeLimits.audio ?? 2} audio, and{" "}
            {me?.freeLimits.videos ?? 1} video per day (50 MB · 48h auto-delete). Starter (₹89 /
            ~$0.96/mo) unlocks 20 images, 10 videos, Watermark Remover &amp; 4K Boost. Pro (₹249 /
            ~$2.69/mo) unlocks unlimited everything + 250 MB storage.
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
                <span>
                  {billing.plan === "PRO"
                    ? "Pro Unlimited"
                    : billing.plan === "STARTER"
                      ? "Starter (₹89)"
                      : "Free Tier"}
                </span>
                {billing.isPaid ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    ACTIVE
                  </span>
                ) : null}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">{me.user?.email}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Images ({periodTag})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.imageUsed} / Unlimited`
                  : `${billing.quota.imageUsed} / ${billing.quota.imageLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Scrubs, watermark removal &amp; HD
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Videos ({periodTag})
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.videoUsed} / Unlimited`
                  : `${billing.quota.videoUsed} / ${billing.quota.videoLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Reels wash, delogo &amp; 4K 60fps
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Music &amp; Voice ({periodTag})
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
                Docs &amp; PPTX ({periodTag})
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

          {pendingSession ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 p-4 text-xs text-slate-700">
              <div>
                <p className="font-semibold text-slate-900">
                  Pending YouPI-PG UPI Order: {pendingSession.orderId} ({pendingSession.currency}{" "}
                  {pendingSession.amount})
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Complete your UPI payment in the checkout tab, then click Verify below if it does
                  not redirect automatically.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={pendingSession.checkoutUrl}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-[#2563EB] ring-1 ring-blue-200 hover:bg-blue-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open UPI Checkout
                </a>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void verifyPayment(pendingSession.paymentId)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {busyAction === "verify" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Verify Payment
                </button>
              </div>
            </div>
          ) : null}

          {/* 3-Tier Plans Grid */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* FREE */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Free Trial
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Light daily metadata scrubbing and C2PA diagnostics.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  $0
                  <span className="text-xs font-medium text-slate-500"> / ₹0 forever</span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    2 images &amp; 1 video scrub per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    2 audio &amp; 2 doc/PPTX scrubs per UTC day
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    50 MB workspace · auto-deleted every 48h
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    Max 50 MB upload · up to 3 files per batch
                  </li>
                  <li className="flex items-center gap-2 text-slate-400">
                    <XCircle className="h-4 w-4 shrink-0 text-slate-400" />
                    No HD Image Enhance or 4K Video Boost
                  </li>
                  <li className="flex items-center gap-2 text-slate-400">
                    <XCircle className="h-4 w-4 shrink-0 text-slate-400" />
                    No Visible Gemini / Corner Watermark Remover
                  </li>
                </ul>
              </div>
              <Link
                href="/"
                className="mt-6 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {billing.plan === "FREE" ? "Current Plan · Open Studio" : "Open Studio"}
              </Link>
            </div>

            {/* STARTER */}
            <div className="flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Starter Creator
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    ~$0.96 / mo
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Ideal monthly quota with Gemini watermark removal &amp; 4K clarity unlocked.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  ${starterUsd}
                  <span className="text-xs font-medium text-slate-500">
                    {" "}
                    / mo ({billing.gateways.youpiCurrency} {starterAmount})
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-slate-900" />
                    20 Images &amp; 10 Videos / Reels per month
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-slate-900" />
                    20 Music / Voice &amp; 20 Docs / PPTX per month
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-slate-900" />
                    Visible Gemini &amp; Video Corner Watermark Remover
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-slate-900" />
                    HD Image Clarity, 2× Upscale &amp; HD / 4K 60fps Boost
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-slate-900" />
                    150 MB workspace storage · 30-day archive retention
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-slate-900" />
                    Up to 15 files per batch / ZIP export
                  </li>
                </ul>
              </div>

              {billing.plan === "STARTER" ? (
                <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
                  Starter Active
                  {billing.currentPeriodEnd
                    ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                    : ""}
                </div>
              ) : billing.isPro ? (
                <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-xs font-semibold text-slate-600">
                  All Starter perks included in Pro
                </div>
              ) : (
                <div className="mt-6 space-y-2">
                  <button
                    type="button"
                    disabled={busyAction !== null || !billing.gateways.youpiEnabled}
                    onClick={() => void startCheckout("STARTER", "youpi-pg")}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "STARTER" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {billing.gateways.youpiEnabled
                        ? `Pay ₹${Math.round(Number(starterAmount))} (~$${starterUsd}) via YouPI UPI`
                        : "YouPI-PG Not Configured"}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null || !billing.gateways.razorpayEnabled}
                      onClick={() => void startCheckout("STARTER", "razorpay")}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Zap className="h-3.5 w-3.5 text-[#2563EB]" />
                      {billing.gateways.razorpayEnabled
                        ? `Razorpay ₹${Math.round(Number(billing.gateways.razorpayStarterAmount ?? starterAmount))}`
                        : "Razorpay Off"}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !billing.gateways.stripeEnabled}
                      onClick={() => void startCheckout("STARTER", "stripe")}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#2563EB]" />
                      {billing.gateways.stripeEnabled
                        ? `Stripe $${billing.gateways.stripeStarterUsd ?? starterUsd}`
                        : "Stripe Off"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* PRO UNLIMITED */}
            <div className="flex flex-col justify-between rounded-2xl border-2 border-[#2563EB] bg-white p-6 shadow-sm">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display flex items-center gap-1.5 text-base font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    Pro Unlimited
                  </h2>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    ~$2.69 / mo
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Unlimited daily/monthly cleaning, watermark removal, 4K 60fps Boost &amp; 250 MB storage.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  ${proUsd}
                  <span className="text-xs font-medium text-slate-500">
                    {" "}
                    / mo ({billing.gateways.youpiCurrency} {proAmount})
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    Unlimited Image, Video, Music, Voice &amp; Doc cleaning
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    Unlimited Visible Gemini &amp; Video Watermark Removal
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    HD Image 2× Upscale &amp; 4K 60fps Video Boost
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    250 MB workspace storage · 30-day archive retention
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    Priority worker queue + larger 250 MB uploads
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    50-file bulk batch cleaning &amp; ZIP exports
                  </li>
                </ul>
              </div>

              {billing.isPro ? (
                <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
                  Pro Unlimited Active
                  {billing.currentPeriodEnd
                    ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                    : ""}
                </div>
              ) : (
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    disabled={busyAction !== null || !billing.gateways.youpiEnabled}
                    onClick={() => void startCheckout("PRO", "youpi-pg")}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "PRO" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {billing.gateways.youpiEnabled
                        ? `Pay ₹${Math.round(Number(proAmount))} (~$${proUsd}) via YouPI UPI`
                        : "YouPI-PG Not Configured"}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null || !billing.gateways.razorpayEnabled}
                      onClick={() => void startCheckout("PRO", "razorpay")}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      {billing.gateways.razorpayEnabled
                        ? `Razorpay ₹${Math.round(Number(billing.gateways.razorpayProAmount ?? proAmount))}`
                        : "Razorpay Off"}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !billing.gateways.stripeEnabled}
                      onClick={() => void startCheckout("PRO", "stripe")}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {billing.gateways.stripeEnabled
                        ? `Stripe $${billing.gateways.stripeProUsd ?? proUsd}`
                        : "Stripe Off"}
                    </button>
                  </div>

                  {billing.gateways.youpiEnabled ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void verifyPayment()}
                      className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {busyAction === "verify" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Verify Last UPI Payment
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          {!billing.gateways.youpiEnabled ||
          !billing.gateways.razorpayEnabled ||
          !billing.gateways.stripeEnabled ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
              Gateway Setup Status:{" "}
              {!billing.gateways.youpiEnabled ? (
                <>YouPI-PG requires <code className="font-mono-tabular">YOUPI_*</code>. </>
              ) : null}
              {!billing.gateways.razorpayEnabled ? (
                <>
                  Razorpay IN UPI/Cards requires{" "}
                  <code className="font-mono-tabular">RAZORPAY_KEY_ID</code> &amp;{" "}
                  <code className="font-mono-tabular">RAZORPAY_KEY_SECRET</code>.{" "}
                </>
              ) : null}
              {!billing.gateways.stripeEnabled ? (
                <>
                  Stripe Global Cards requires{" "}
                  <code className="font-mono-tabular">STRIPE_SECRET_KEY</code> &amp;{" "}
                  <code className="font-mono-tabular">STRIPE_WEBHOOK_SECRET</code>.
                </>
              ) : null}
            </p>
          ) : null}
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
