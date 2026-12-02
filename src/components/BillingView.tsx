"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";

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
    stripePublishableKey?: string;
    stripeStarterUsd?: string;
    stripeProUsd?: string;
    razorpayEnabled?: boolean;
    razorpayKeyId?: string | null;
    razorpayStarterAmount?: string;
    razorpayProAmount?: string;
  };
}

interface StripeInvoiceItem {
  id: string;
  number: string | null;
  status: string;
  amountUsd: string;
  currency: string;
  plan: "STARTER" | "PRO";
  createdAt: string;
  dueDate: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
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

function loadRazorpaySdk(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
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

function CheckoutReturnWatcher({
  onStripeReturn,
  onYoupiReturn,
  onCanceled,
}: {
  onStripeReturn: (sessionId: string) => void;
  onYoupiReturn: (paymentId?: string) => void;
  onCanceled: () => void;
}) {
  const searchParams = useSearchParams();
  const checkoutState = searchParams.get("checkout");
  const providerParam = searchParams.get("provider");
  const paymentIdParam =
    searchParams.get("payment_id") || searchParams.get("paymentId");
  const stripeSessionParam = searchParams.get("session_id");

  useEffect(() => {
    if (providerParam === "stripe" && stripeSessionParam) {
      onStripeReturn(stripeSessionParam);
      return;
    }
    if (
      checkoutState === "return" ||
      (providerParam === "youpi-pg" && paymentIdParam)
    ) {
      onYoupiReturn(paymentIdParam || undefined);
    } else if (checkoutState === "canceled") {
      onCanceled();
    }
  }, [
    checkoutState,
    providerParam,
    paymentIdParam,
    stripeSessionParam,
    onStripeReturn,
    onYoupiReturn,
    onCanceled,
  ]);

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
  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<
    "STARTER" | "PRO" | "INV_STARTER" | "INV_PRO" | "verify" | null
  >(null);
  const [pendingSession, setPendingSession] = useState<PendingCheckout | null>(null);
  const [invoices, setInvoices] = useState<StripeInvoiceItem[]>([]);
  const [latestInvoiceUrl, setLatestInvoiceUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/billing/stripe/invoices");
      if (!res.ok) return;
      const json = await safeReadJson<{ invoices?: StripeInvoiceItem[] }>(res);
      if (Array.isArray(json.invoices)) {
        setInvoices(json.invoices);
      }
    } catch {
      // Optional invoice history fetch
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      const json = await safeReadJson<AuthMeResponse>(res);
      setMe(json);
      if (json.authenticated && json.billing?.gateways.stripeEnabled) {
        void loadInvoices();
      }
    } catch {
      setError("Failed to load account billing status.");
    } finally {
      setStatusLoading(false);
    }
  }, [loadInvoices]);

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
        const json = await safeReadJson<{
          plan?: string;
          error?: { message?: string };
        }>(res);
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
        window.dispatchEvent(new Event("acr:refresh-bar"));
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
            invoiceUrl?: string | null;
            error?: { message?: string };
          }>(r);
          if (r.ok && j.activated) {
            setNotice(`Stripe payment confirmed automatically! ${j.plan} plan is now active.`);
            if (j.invoiceUrl) {
              setLatestInvoiceUrl(j.invoiceUrl);
            }
            window.dispatchEvent(new Event("acr:refresh-bar"));
            await loadStatus();
          } else {
            setNotice(
              j?.error?.message ||
                "Confirming Stripe payment automatically — refresh in a few seconds."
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

  async function generateInvoice(plan: "STARTER" | "PRO") {
    setBusyAction(plan === "STARTER" ? "INV_STARTER" : "INV_PRO");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/billing/stripe/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const json = await safeReadJson<{
        invoice?: StripeInvoiceItem;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json.invoice) {
        throw new Error(json?.error?.message || "Could not generate Stripe invoice");
      }
      setNotice(
        `Invoice ${json.invoice.number || json.invoice.id} created ($${json.invoice.amountUsd}). Completing payment auto-activates ${plan} immediately.`
      );
      if (json.invoice.hostedInvoiceUrl) {
        setLatestInvoiceUrl(json.invoice.hostedInvoiceUrl);
      }
      await loadInvoices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate invoice");
    } finally {
      setBusyAction(null);
    }
  }

  const handleCanceled = useCallback(() => {
    setNotice("Checkout was canceled. Your current plan remains active.");
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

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
      const json = await safeReadJson<{
        paymentId?: string;
        orderId?: string;
        amount?: string;
        amountPaise?: string;
        currency?: string;
        status?: string;
        checkoutUrl?: string;
        razorpayKeyId?: string;
        userName?: string;
        userEmail?: string;
        error?: { message?: string };
      }>(res);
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
              const confirmJson = await safeReadJson<{
                plan?: string;
                error?: { message?: string };
              }>(confirmRes);
              if (!confirmRes.ok) {
                throw new Error(confirmJson?.error?.message || "Razorpay verification failed");
              }
              setNotice(`Razorpay payment confirmed! ${confirmJson.plan} plan is now active.`);
              window.dispatchEvent(new Event("acr:refresh-bar"));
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

  const billing = me?.billing ?? null;
  const starterAmount =
    billing?.tiers?.starter.inr ?? billing?.gateways.youpiStarterAmount ?? "89.00";
  const starterUsd =
    billing?.gateways.stripeStarterUsd ?? billing?.tiers?.starter.usdApprox ?? "0.96";
  const proAmount =
    billing?.tiers?.pro.inr ??
    billing?.gateways.youpiProAmount ??
    billing?.gateways.youpiAmount ??
    "249.00";
  const proUsd = billing?.gateways.stripeProUsd ?? billing?.tiers?.pro.usdApprox ?? "2.69";
  const currencyCode = billing?.gateways.youpiCurrency ?? "INR";
  const youpiAutoReady = Boolean(
    billing?.gateways.youpiEnabled && billing?.gateways.youpiPaymentMethod === "UPI"
  );
  const showInrPrices = Boolean(youpiAutoReady || billing?.gateways.razorpayEnabled);
  const periodTag =
    billing?.quota.periodType === "MONTHLY"
      ? billing.quota.monthKey || billing.quota.dateKey
      : billing?.quota.dateKey || "UTC";

  function renderUpgradeActions(
    tier: "STARTER" | "PRO",
    usdLabel: string,
    inrLabel: string,
    accent: "dark" | "blue"
  ) {
    if (!billing) return null;
    const isStripePrimary = Boolean(billing.gateways.stripeEnabled);
    const primaryBtnClass =
      accent === "blue"
        ? "flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
        : "flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";
    const secondaryBtnClass =
      accent === "blue"
        ? "flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-45"
        : "flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45";
    const invBusy = busyAction === (tier === "STARTER" ? "INV_STARTER" : "INV_PRO");

    return (
      <div className="mt-6 space-y-2.5">
        {isStripePrimary ? (
          <>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void startCheckout(tier, "stripe")}
              className={primaryBtnClass}
            >
              {busyAction === tier ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" />
              )}
              <span>
                Pay ${tier === "STARTER"
                  ? billing.gateways.stripeStarterUsd ?? usdLabel
                  : billing.gateways.stripeProUsd ?? usdLabel}{" "}
                Instant · Auto-Confirm
              </span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void generateInvoice(tier)}
              className={`${secondaryBtnClass} w-full`}
            >
              {invBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>Generate Hosted Stripe Invoice (Email / PDF)</span>
            </button>

            {youpiAutoReady || billing.gateways.razorpayEnabled ? (
              <div className="grid grid-cols-1 gap-2">
                {youpiAutoReady ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void startCheckout(tier, "youpi-pg")}
                    className={secondaryBtnClass}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>
                      YouPI Direct UPI ₹{Math.round(Number(inrLabel))} (Auto-Confirm · No UTR)
                    </span>
                  </button>
                ) : null}
                {billing.gateways.razorpayEnabled ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void startCheckout(tier, "razorpay")}
                    className={secondaryBtnClass}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                      Razorpay Instant ₹
                      {Math.round(
                        Number(
                          tier === "STARTER"
                            ? billing.gateways.razorpayStarterAmount ?? inrLabel
                            : billing.gateways.razorpayProAmount ?? inrLabel
                        )
                      )}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <>
            {youpiAutoReady ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void startCheckout(tier, "youpi-pg")}
                className={primaryBtnClass}
              >
                {busyAction === tier ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <QrCode className="h-3.5 w-3.5" />
                )}
                <span>Pay ₹{Math.round(Number(inrLabel))} (~${usdLabel}) Auto UPI</span>
              </button>
            ) : null}
            {billing.gateways.razorpayEnabled ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void startCheckout(tier, "razorpay")}
                className={youpiAutoReady ? `${secondaryBtnClass} w-full` : primaryBtnClass}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>
                  Pay ₹
                  {Math.round(
                    Number(
                      tier === "STARTER"
                        ? billing.gateways.razorpayStarterAmount ?? inrLabel
                        : billing.gateways.razorpayProAmount ?? inrLabel
                    )
                  )}{" "}
                  Instant via Razorpay
                </span>
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Suspense fallback={null}>
        <CheckoutReturnWatcher
          onStripeReturn={handleStripeReturn}
          onYoupiReturn={(pid) => void verifyPayment(pid)}
          onCanceled={handleCanceled}
        />
      </Suspense>

      {notice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{notice}</span>
          {latestInvoiceUrl ? (
            <a
              href={latestInvoiceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100"
            >
              <ExternalLink className="h-3 w-3" />
              Open Stripe Invoice
            </a>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Account Session & Live Quota Panel */}
      {!statusLoading && (!me?.authenticated || !billing) ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
          <div className="max-w-2xl">
            <p className="font-display text-sm font-bold text-slate-900">
              Sign in for instant auto-confirmed plans and downloadable Stripe Invoices
            </p>
            <p className="mt-1 text-slate-500">
              Free accounts include {me?.freeLimits.images ?? 2} images,{" "}
              {me?.freeLimits.documents ?? 2} documents, {me?.freeLimits.audio ?? 2} audio files,
              and {me?.freeLimits.videos ?? 1} video per day with 50 MB workspace storage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login?next=/billing"
              className="rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Sign In to Upgrade
            </Link>
            <Link
              href="/register?next=/billing"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Free Account
            </Link>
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
                    ? showInrPrices
                      ? "Starter (₹89)"
                      : "Starter Creator"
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
      ) : null}

      {pendingSession ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 p-4 text-xs text-slate-700">
          <div>
            <p className="font-semibold text-slate-900">
              Pending YouPI-PG UPI Order: {pendingSession.orderId} ({pendingSession.currency}{" "}
              {pendingSession.amount})
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Complete your UPI payment in the checkout tab, then click Verify below if it does not
              redirect automatically.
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

      {/* Always-SSR 3-Tier Pricing Grid */}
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
              <span className="text-xs font-medium text-slate-500">
                {" "}
                / forever{showInrPrices ? " (₹0)" : ""}
              </span>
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
              <span className="text-xs font-medium text-slate-500">
                {showInrPrices ? ` / mo (${currencyCode} ${starterAmount})` : " / mo · Stripe"}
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
            <Link
              href="/login?next=/billing"
              className="mt-6 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Sign In to Get Starter (${starterUsd}/mo)
            </Link>
          ) : (
            renderUpgradeActions("STARTER", starterUsd, starterAmount, "dark")
          )}
        </article>

        {/* PRO UNLIMITED */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-[#2563EB] bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-1.5 text-base font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-[#2563EB]" />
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
              <span className="text-xs font-medium text-slate-500">
                {showInrPrices ? ` / mo (${currencyCode} ${proAmount})` : " / mo · Stripe"}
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

          {billing?.isPro ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
              Pro Unlimited Active
              {billing.currentPeriodEnd
                ? ` until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                : ""}
            </div>
          ) : !billing ? (
            <Link
              href="/login?next=/billing"
              className="mt-6 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sign In to Get Pro (${proUsd}/mo)
            </Link>
          ) : (
            renderUpgradeActions("PRO", proUsd, proAmount, "blue")
          )}
        </article>
      </div>

      {/* Stripe Invoices & Receipts */}
      {me?.authenticated && billing?.gateways.stripeEnabled ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-[#2563EB]" />
                Stripe Invoices &amp; Receipts (Automatic Confirmation)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Every Stripe Checkout payment and B2B hosted invoice is auto-confirmed with zero
                manual verification and includes a downloadable PDF invoice.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadInvoices()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Invoices
            </button>
          </div>

          {invoices.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
              No Stripe invoices generated yet. Complete an instant Stripe Checkout purchase or
              click <strong>Generate Hosted Stripe Invoice (Email / PDF)</strong> on any plan above.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Invoice #</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono-tabular py-2.5 pr-3 font-medium text-slate-900">
                        {inv.number || inv.id.slice(0, 14)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-700">{inv.plan}</td>
                      <td className="font-mono-tabular py-2.5 pr-3 text-slate-700">
                        ${inv.amountUsd} {inv.currency}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            inv.status === "paid"
                              ? "bg-emerald-100 text-emerald-700"
                              : inv.status === "open"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {new Date(inv.createdAt).toLocaleDateString()}
                      </td>
                      <td className="space-x-2 py-2.5 text-right">
                        {inv.hostedInvoiceUrl ? (
                          <a
                            href={inv.hostedInvoiceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {inv.status === "open" ? "Pay / View" : "View"}
                          </a>
                        ) : null}
                        {inv.invoicePdf ? (
                          <a
                            href={inv.invoicePdf}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            PDF
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {billing &&
      !billing.gateways.stripeEnabled &&
      !billing.gateways.razorpayEnabled &&
      !youpiAutoReady ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
          Automatic Gateway Setup Required: Configure{" "}
          <code className="font-mono-tabular">STRIPE_SECRET_KEY</code>,{" "}
          <code className="font-mono-tabular">NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code>, and{" "}
          <code className="font-mono-tabular">STRIPE_WEBHOOK_SECRET</code> for instant automatic
          checkout &amp; Stripe Invoicing.
        </p>
      ) : null}
    </div>
  );
}
