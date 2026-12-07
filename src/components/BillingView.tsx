"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";

export interface BillingSummary {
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
      usd: string;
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
      usd: string;
      storageMb: number;
      retentionDays: number;
    };
  };
  gateways: {
    stripeEnabled?: boolean;
    stripePublishableKey?: string;
    stripeStarterUsd?: string;
    stripeProUsd?: string;
  };
}

interface AuthMeResponse {
  authenticated: boolean;
  user: { id: string; email: string; name: string } | null;
  billing: BillingSummary | null;
  freeLimits: { images: number; videos: number; documents?: number; audio?: number };
}

function CheckoutReturnWatcher({
  onStripeReturn,
  onCanceled,
}: {
  onStripeReturn: (sessionId: string) => void;
  onCanceled: () => void;
}) {
  const searchParams = useSearchParams();
  const checkoutState = searchParams.get("checkout");
  const providerParam = searchParams.get("provider");
  const stripeSessionParam = searchParams.get("session_id");

  useEffect(() => {
    if (providerParam === "stripe" && stripeSessionParam) {
      onStripeReturn(stripeSessionParam);
      return;
    }
    if (checkoutState === "canceled") {
      onCanceled();
    }
  }, [checkoutState, providerParam, stripeSessionParam, onStripeReturn, onCanceled]);

  return null;
}

async function safeReadJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const raw = await res.text();
  if (!raw || !raw.trim()) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    const cleanSnippet = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    throw new Error(
      `Gateway returned HTTP ${res.status} (${cleanSnippet || "non-JSON response"}).`
    );
  }
}

export function BillingView() {
  const router = useRouter();
  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"STARTER" | "PRO" | "verify" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      const json = await safeReadJson<AuthMeResponse>(res);
      setMe(json);
    } catch {
      setError("Failed to load account billing status.");
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const handleStripeReturn = useCallback(
    (sessionId: string) => {
      setBusyAction("verify");
      fetch("/api/v1/billing/stripe/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })
        .then(async (r) => {
          const j = await safeReadJson<{
            activated?: boolean;
            plan?: string;
            error?: { message?: string };
          }>(r);
          if (r.ok && j.activated) {
            setNotice(`Payment confirmed. ${j.plan} plan is now active.`);
            window.dispatchEvent(new Event("acr:refresh-bar"));
            await loadStatus();
          } else {
            setNotice(
              j?.error?.message ||
              "Confirming payment automatically — refresh in a few seconds."
            );
          }
        })
        .catch((err) =>
          setError(
            err instanceof Error ? err.message : "Failed to confirm Stripe checkout session."
          )
        )
        .finally(() => setBusyAction(null));
    },
    [loadStatus]
  );

  const handleCanceled = useCallback(() => {
    setNotice("Checkout was canceled. Your current plan remains active.");
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function startCheckout(plan: "STARTER" | "PRO") {
    setBusyAction(plan);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "stripe", plan }),
      });
      const json = await safeReadJson<{
        checkoutUrl?: string;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json.checkoutUrl) {
        throw new Error(json?.error?.message || "Could not open Stripe payment checkout");
      }
      window.location.href = json.checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout error");
      setBusyAction(null);
    }
  }

  const billing = me?.billing ?? null;
  const starterUsd =
    billing?.gateways.stripeStarterUsd ?? billing?.tiers?.starter.usd ?? "0.96";
  const proUsd = billing?.gateways.stripeProUsd ?? billing?.tiers?.pro.usd ?? "2.69";
  const periodTag =
    billing?.quota.periodType === "MONTHLY"
      ? billing.quota.monthKey || billing.quota.dateKey
      : billing?.quota.dateKey || "UTC";

  function renderPayButton(
    tier: "STARTER" | "PRO",
    usdLabel: string,
    accent: "dark" | "blue"
  ) {
    if (!billing) return null;
    const primaryBtnClass =
      accent === "blue"
        ? "mt-6 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
        : "mt-6 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";

    return (
      <button
        type="button"
        disabled={busyAction !== null || !billing.gateways.stripeEnabled}
        onClick={() => void startCheckout(tier)}
        className={primaryBtnClass}
      >
        {busyAction === tier ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CreditCard className="h-3.5 w-3.5" />
        )}
        <span>Pay ${usdLabel} Instant</span>
      </button>
    );
  }

  return (
    <div className="space-y-5">
      <Suspense fallback={null}>
        <CheckoutReturnWatcher
          onStripeReturn={handleStripeReturn}
          onCanceled={handleCanceled}
        />
      </Suspense>

      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {!statusLoading && (!me?.authenticated || !billing) ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
          <div className="max-w-2xl">
            <p className="font-display text-sm font-bold text-slate-900">
              Sign in to upgrade instantly with Stripe
            </p>
            <p className="mt-1 text-slate-500">
              Free accounts include {me?.freeLimits.images ?? 2} images,{" "}
              {me?.freeLimits.documents ?? 2} documents, {me?.freeLimits.audio ?? 2} audio files,
              and {me?.freeLimits.videos ?? 1} video per day with 50 MB workspace storage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => router.push("/login?next=/billing")}
              className="rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Sign In to Upgrade
            </button>
            <button
              type="button"
              onClick={() => router.push("/register?next=/billing")}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Free Account
            </button>
          </div>
        </div>
      ) : null}

      {me?.authenticated && billing ? (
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
                    ? "Starter Creator"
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
                : `${billing.quota.audioUsed ?? 0} / ${billing.quota.audioLimit ?? FREE_QUOTA_DEFAULTS.audioPerDay}`}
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
                : `${billing.quota.documentUsed ?? 0} / ${billing.quota.documentLimit ?? FREE_QUOTA_DEFAULTS.documentsPerDay}`}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              PDF, DOCX resumes &amp; PPTX decks
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* FREE */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Free Trial</h2>
            <p className="mt-1 text-xs text-slate-500">
              Daily metadata scrubbing, C2PA inspection, and Unicode text sanitization.
            </p>
            <p className="font-display mt-4 text-3xl font-bold text-slate-900">
              $0
              <span className="text-xs font-medium text-slate-500"> / forever</span>
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {FREE_QUOTA_DEFAULTS.imagesPerDay} images &amp; {FREE_QUOTA_DEFAULTS.videosPerDay} video scrub per UTC day
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {FREE_QUOTA_DEFAULTS.audioPerDay} audio &amp; {FREE_QUOTA_DEFAULTS.documentsPerDay} doc/PPTX scrubs per UTC day
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {FREE_QUOTA_DEFAULTS.storageMb} MB workspace · auto-deleted every {FREE_QUOTA_DEFAULTS.retentionHours}h
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Max {FREE_QUOTA_DEFAULTS.maxUploadMb} MB upload · up to {FREE_QUOTA_DEFAULTS.maxBatchFiles} files per batch · Unlimited browser inspection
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
            {billing?.plan === "FREE" ? "Current Plan · Open Studio" : "Start Free in Studio"}
          </Link>
        </article>

        {/* STARTER */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">Starter Creator</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                ${starterUsd} / mo
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Ideal monthly quota with Gemini watermark removal, HD upscaling, and REST API keys.
            </p>
            <p className="font-display mt-4 text-3xl font-bold text-slate-900">
              ${starterUsd}
              <span className="text-xs font-medium text-slate-500"> / mo</span>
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
                Up to 15 files per batch / ZIP export + API access
              </li>
            </ul>
          </div>

          {billing?.plan === "STARTER" ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
              Starter Active
              {billing.currentPeriodEnd
                ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                : ""}
            </div>
          ) : billing?.isPro ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-xs font-semibold text-slate-600">
              All Starter perks included in Pro
            </div>
          ) : !billing ? (
            <button
              type="button"
              onClick={() => router.push("/login?next=/billing")}
              className="mt-6 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Pay ${starterUsd} Instant
            </button>
          ) : (
            renderPayButton("STARTER", starterUsd, "dark")
          )}
        </article>

        {/* PRO UNLIMITED */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-[#2563EB] bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-1.5 text-base font-bold text-slate-900">
                <Zap className="h-4 w-4 text-[#2563EB]" />
                Pro Unlimited
              </h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                ${proUsd} / mo
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Unlimited daily/monthly cleaning, watermark removal, 4K 60fps Boost &amp; 250 MB
              storage.
            </p>
            <p className="font-display mt-4 text-3xl font-bold text-slate-900">
              ${proUsd}
              <span className="text-xs font-medium text-slate-500"> / mo</span>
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

          {billing?.isPro ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
              Pro Unlimited Active
              {billing.currentPeriodEnd
                ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                : ""}
            </div>
          ) : !billing ? (
            <button
              type="button"
              onClick={() => router.push("/login?next=/billing")}
              className="mt-6 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Pay ${proUsd} Instant
            </button>
          ) : (
            renderPayButton("PRO", proUsd, "blue")
          )}
        </article>
      </div>

      {billing && !billing.gateways.stripeEnabled ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
          Stripe Setup Required: Configure{" "}
          <code className="font-mono-tabular">STRIPE_SECRET_KEY</code>,{" "}
          <code className="font-mono-tabular">NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code>, and{" "}
          <code className="font-mono-tabular">STRIPE_WEBHOOK_SECRET</code> for instant checkout.
        </p>
      ) : null}
    </div>
  );
}
