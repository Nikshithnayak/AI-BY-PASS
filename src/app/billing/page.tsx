"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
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
    imageRemaining: number | null;
    videoRemaining: number | null;
  };
  gateways: {
    stripeEnabled: boolean;
    razorpayEnabled: boolean;
  };
}

interface AuthMeResponse {
  authenticated: boolean;
  user: { id: string; email: string; name: string } | null;
  billing: BillingSummary | null;
  freeLimits: { images: number; videos: number };
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function BillingContent() {
  const searchParams = useSearchParams();
  const checkoutState = searchParams.get("checkout");
  const providerParam = searchParams.get("provider");
  const sessionId = searchParams.get("session_id");

  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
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

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (
      checkoutState === "success" &&
      providerParam === "stripe" &&
      sessionId
    ) {
      fetch("/api/v1/billing/stripe/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })
        .then(async (res) => {
          const json = await res.json();
          if (!res.ok) {
            throw new Error(json?.error?.message || "Stripe confirmation pending");
          }
          setNotice("Pro subscription activated! Daily limits are now unlocked.");
          window.dispatchEvent(new Event("amb:refresh-bar"));
          await loadStatus();
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Could not verify Stripe payment");
        });
    } else if (checkoutState === "canceled") {
      setNotice("Checkout was canceled. Your account remains on the Free plan.");
    }
  }, [checkoutState, providerParam, sessionId, loadStatus]);

  async function startStripeCheckout() {
    setBusyProvider("stripe");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "stripe" }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not start Stripe checkout");
      }
      if (json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stripe checkout error");
    } finally {
      setBusyProvider(null);
    }
  }

  async function startRazorpayCheckout() {
    setBusyProvider("razorpay");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "razorpay" }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not start Razorpay checkout");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay Checkout script.");
      }

      const rzp = new window.Razorpay({
        key: json.keyId,
        amount: json.amount,
        currency: json.currency,
        name: json.name,
        description: json.description,
        ...(json.subscriptionId ? { subscription_id: json.subscriptionId } : {}),
        ...(json.orderId ? { order_id: json.orderId } : {}),
        prefill: json.prefill,
        theme: { color: "#2563EB" },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_subscription_id?: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/v1/billing/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verifyJson = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(
              verifyJson?.error?.message || "Razorpay payment verification failed."
            );
            return;
          }
          setNotice("Razorpay payment verified! Pro plan is now active.");
          window.dispatchEvent(new Event("amb:refresh-bar"));
          await loadStatus();
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Razorpay checkout error");
    } finally {
      setBusyProvider(null);
    }
  }

  async function openStripePortal() {
    setBusyProvider("portal");
    setError(null);
    try {
      const res = await fetch("/api/v1/billing/portal", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not open billing portal");
      }
      if (json.portalUrl) window.location.href = json.portalUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Portal failed");
    } finally {
      setBusyProvider(null);
    }
  }

  const billing = me?.billing;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
          Plans &amp; Billing
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Free tier covers 2 image exports/scrubs and 1 video render per UTC day.
          Upgrade for $1/month for unlimited daily exports.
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
            Sign in to view usage or subscribe
          </p>
          <p className="mt-1 text-slate-500">
            Free accounts include {me?.freeLimits.images ?? 2} images and{" "}
            {me?.freeLimits.videos ?? 1} video per day with no IP/device signup restrictions.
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
          <div className="grid gap-3 sm:grid-cols-3">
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
              <p className="mt-1 text-[11px] text-slate-500">{me.user?.email}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Images ({billing.quota.dateKey} UTC)
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.imageUsed} / Unlimited`
                  : `${billing.quota.imageUsed} / ${billing.quota.imageLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Includes exports &amp; metadata scrubs
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Videos ({billing.quota.dateKey} UTC)
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                {billing.isPro
                  ? `${billing.quota.videoUsed} / Unlimited`
                  : `${billing.quota.videoUsed} / ${billing.quota.videoLimit}`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                FFmpeg renders &amp; container scrubs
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
                    Unlimited metadata &amp; C2PA inspections
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Multiple accounts allowed on one IP/device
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
                    $1 / Month
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Removes daily image and video limits on this account.
                </p>
                <p className="font-display mt-4 text-3xl font-bold text-slate-900">
                  $1
                  <span className="text-xs font-medium text-slate-500"> / month</span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Unlimited daily image exports &amp; scrubs
                  </li>
                  <li className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#2563EB]" />
                    Unlimited daily FFmpeg video renders
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                    Batch processing &amp; streaming ZIP export
                  </li>
                </ul>
              </div>

              {billing.isPro ? (
                <div className="mt-6 space-y-2">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                    Pro active via {(billing.provider || "gateway").toUpperCase()}
                    {billing.currentPeriodEnd
                      ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                      : ""}
                  </div>
                  {billing.provider === "stripe" && billing.gateways.stripeEnabled ? (
                    <button
                      type="button"
                      disabled={busyProvider === "portal"}
                      onClick={openStripePortal}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {busyProvider === "portal" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Manage Stripe Billing
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    disabled={busyProvider !== null || !billing.gateways.stripeEnabled}
                    onClick={startStripeCheckout}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyProvider === "stripe" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {billing.gateways.stripeEnabled
                        ? "Subscribe $1/mo with Stripe"
                        : "Stripe (Set STRIPE_SECRET_KEY in env)"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyProvider !== null || !billing.gateways.razorpayEnabled}
                    onClick={startRazorpayCheckout}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyProvider === "razorpay" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {billing.gateways.razorpayEnabled
                        ? "Pay $1 / Subscribe with Razorpay"
                        : "Razorpay (Set RAZORPAY_KEY_ID & SECRET in env)"}
                    </span>
                  </button>

                  {!billing.gateways.stripeEnabled && !billing.gateways.razorpayEnabled ? (
                    <p className="text-[11px] text-amber-700">
                      Add Stripe (<code className="font-mono-tabular">STRIPE_SECRET_KEY</code>) and/or Razorpay (<code className="font-mono-tabular">RAZORPAY_KEY_ID</code>, <code className="font-mono-tabular">RAZORPAY_KEY_SECRET</code>) keys in server environment variables to enable live checkout.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </>
      )}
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
