import crypto from "node:crypto";
import type Stripe from "stripe";
import { ensureStripeCustomer, getStripeClient } from "@/lib/billing/stripe-client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export type YoupiPaymentMethod = "UPI" | "MANUAL_UPI";
export type PaidPlanChoice = "STARTER" | "PRO";

export interface YoupiWebhookPayload {
  event?: string;
  deliveryId?: string;
  timestamp?: number | string;
  paymentId?: string;
  orderId?: string;
  attemptId?: string;
  amount?: string;
  amountPaise?: number | string;
  currency?: string;
  method?: string;
  utr?: string;
  verificationTag?: string;
  verificationLevel?: number;
  settlementState?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface YoupiPaymentRecord {
  paymentId: string;
  orderId: string;
  amount: string;
  amountPaise: string;
  currency: string;
  status: string;
  settlementState?: string;
  method?: string;
  checkoutUrl?: string;
  completedAt?: string | null;
  utr?: string;
  metadata?: Record<string, unknown>;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length || a.length % 2 !== 0) return false;
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function computeHmacHex(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data, "utf8").digest("hex");
}

export function resolvePlanAmountInr(plan: PaidPlanChoice): string {
  return plan === "STARTER" ? env.youpiStarterAmount : env.youpiProAmount;
}

export function inferPaidPlanFromPayment(input: {
  metaPlan?: unknown;
  pendingPlan?: string | null;
  amount?: string | number | null;
}): PaidPlanChoice {
  const metaRaw =
    typeof input.metaPlan === "string" ? input.metaPlan.trim().toUpperCase() : "";
  if (metaRaw === "STARTER" || metaRaw === "STARTER_MONTHLY") return "STARTER";
  if (metaRaw === "PRO" || metaRaw === "PRO_MONTHLY") return "PRO";

  const amountNum = Number(input.amount);
  const starterNum = Number(env.youpiStarterAmount);
  const proNum = Number(env.youpiProAmount);
  if (Number.isFinite(amountNum) && amountNum > 0) {
    if (Math.abs(amountNum - starterNum) < Math.abs(amountNum - proNum)) {
      return "STARTER";
    }
    return "PRO";
  }

  return input.pendingPlan === "STARTER" ? "STARTER" : "PRO";
}

/**
 * Verifies an incoming YouPI-PG webhook against `X-Gateway-Signature` (and
 * optional `X-Gateway-Signature-V2`, `X-Gateway-Timestamp`, `X-Gateway-Delivery-Id`).
 */
export function verifyYoupiWebhookSignature(input: {
  rawBody: string;
  signatureHeader: string;
  secret: string;
  signatureV2Header?: string | null;
  timestampHeader?: string | null;
  deliveryIdHeader?: string | null;
  toleranceMs?: number;
  nowMs?: number;
}): {
  valid: boolean;
  reason?: string;
  payload?: YoupiWebhookPayload;
} {
  const { rawBody, signatureHeader, secret } = input;
  if (!secret || !signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return { valid: false, reason: "Missing secret or sha256= signature header" };
  }

  const nowMs = input.nowMs ?? Date.now();
  const toleranceMs = input.toleranceMs ?? 2 * 60 * 60 * 1000;
  const sigHex = signatureHeader.slice("sha256=".length).trim().toLowerCase();

  const tsRaw =
    input.timestampHeader !== undefined && input.timestampHeader !== null
      ? String(input.timestampHeader).trim()
      : "";
  if (tsRaw) {
    const tsNum = Number(tsRaw);
    if (!Number.isFinite(tsNum) || Math.abs(nowMs - tsNum) > toleranceMs) {
      return { valid: false, reason: "Webhook timestamp outside tolerance window" };
    }
  }

  const expectedRaw = computeHmacHex(rawBody, secret);
  const expectedTimestamped = tsRaw
    ? computeHmacHex(`${tsRaw}.${rawBody}`, secret)
    : "";

  const matchesRaw = timingSafeHexEqual(expectedRaw, sigHex);
  const matchesTimestamped = Boolean(
    expectedTimestamped && timingSafeHexEqual(expectedTimestamped, sigHex)
  );

  if (!matchesRaw && !matchesTimestamped) {
    return { valid: false, reason: "Signature mismatch" };
  }

  if (input.signatureV2Header) {
    if (!input.signatureV2Header.startsWith("sha256=") || !tsRaw) {
      return { valid: false, reason: "Malformed V2 signature or missing timestamp" };
    }
    const v2Hex = input.signatureV2Header.slice("sha256=".length).trim().toLowerCase();
    if (!timingSafeHexEqual(expectedTimestamped, v2Hex)) {
      return { valid: false, reason: "V2 signature mismatch" };
    }
  }

  let parsed: YoupiWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as YoupiWebhookPayload;
  } catch {
    return { valid: false, reason: "Malformed JSON body" };
  }

  if (parsed.timestamp !== undefined && parsed.timestamp !== null) {
    const bodyTs = Number(parsed.timestamp);
    if (!Number.isFinite(bodyTs) || Math.abs(nowMs - bodyTs) > toleranceMs) {
      return { valid: false, reason: "Payload timestamp outside tolerance window" };
    }
    if (tsRaw && String(parsed.timestamp).trim() !== tsRaw) {
      return { valid: false, reason: "Header timestamp does not match payload" };
    }
  }

  if (
    input.deliveryIdHeader &&
    parsed.deliveryId &&
    String(parsed.deliveryId).trim() !== String(input.deliveryIdHeader).trim()
  ) {
    return { valid: false, reason: "Delivery ID mismatch" };
  }

  return { valid: true, payload: parsed };
}

export function isYoupiPaidOutcome(input: {
  eventOrStatus?: string | null;
  settlementState?: string | null;
  acceptObservedSuccess?: boolean;
}): boolean {
  const state = (input.eventOrStatus || "").trim().toUpperCase();
  const settlement = (input.settlementState || "").trim().toUpperCase();

  if (state === "RECONCILED") {
    return !settlement || settlement === "RECONCILED";
  }
  if (state === "SUCCESS") {
    return true;
  }
  if (state === "OBSERVED_SUCCESS" && input.acceptObservedSuccess) {
    return true;
  }
  return false;
}

function buildCheckoutUrl(rawCheckoutUrl: string | undefined, paymentId: string): string {
  if (env.youpiCheckoutUrl) {
    return `${env.youpiCheckoutUrl}/checkout/${encodeURIComponent(paymentId)}`;
  }
  if (rawCheckoutUrl) return rawCheckoutUrl;
  return `${env.youpiApiUrl}/checkout/${encodeURIComponent(paymentId)}`;
}

export async function createYoupiCheckoutSession(
  user: {
    id: string;
    email: string;
    name: string;
  },
  methodOrOpts?:
    | YoupiPaymentMethod
    | { plan?: PaidPlanChoice; method?: YoupiPaymentMethod }
): Promise<{
  provider: "youpi-pg";
  plan: PaidPlanChoice;
  paymentId: string;
  orderId: string;
  amount: string;
  amountPaise: string;
  currency: string;
  status: string;
  method: YoupiPaymentMethod;
  checkoutUrl: string;
}> {
  const opts =
    typeof methodOrOpts === "string"
      ? { method: methodOrOpts, plan: "PRO" as PaidPlanChoice }
      : {
        plan: methodOrOpts?.plan ?? "PRO",
        method: methodOrOpts?.method,
      };

  const plan: PaidPlanChoice = opts.plan === "STARTER" ? "STARTER" : "PRO";
  const amount = resolvePlanAmountInr(plan);
  const merchantKey = env.youpiMerchantKey || env.youpiWebhookSecret;
  const orderId = `ACR_${plan === "STARTER" ? "STR" : "PRO"}_${user.id.slice(-8)}_${Date.now()}`;
  const method = opts.method || env.youpiPaymentMethod;

  const res = await fetch(`${env.youpiApiUrl}/api/v1/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": env.youpiMerchantId,
      "X-Merchant-Key": merchantKey,
      "Idempotency-Key": orderId,
    },
    body: JSON.stringify({
      orderId,
      amount,
      currency: env.youpiCurrency,
      method,
      returnUrl: `${env.appUrl}/billing?checkout=return&provider=youpi-pg`,
      customer: {
        email: user.email,
        fullName: user.name,
      },
      metadata: {
        userId: user.id,
        email: user.email,
        plan: plan === "STARTER" ? "STARTER_MONTHLY" : "PRO_MONTHLY",
      },
    }),
  });

  const json = (await res.json().catch(() => ({}))) as Partial<YoupiPaymentRecord> & {
    error?: string;
    message?: string;
  };

  if (!res.ok || !json.paymentId) {
    throw new Error(
      json.message || json.error || `Failed to create YouPI-PG session (HTTP ${res.status})`
    );
  }

  const checkoutUrl = buildCheckoutUrl(json.checkoutUrl, json.paymentId);

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: {
      pendingPlan: plan,
      provider: "youpi-pg",
      providerOrderId: json.orderId || orderId,
      providerPaymentId: json.paymentId,
    },
    create: {
      userId: user.id,
      plan: "FREE",
      pendingPlan: plan,
      status: "INACTIVE",
      provider: "youpi-pg",
      providerOrderId: json.orderId || orderId,
      providerPaymentId: json.paymentId,
      amountUsdCents: plan === "STARTER" ? 96 : 269,
    },
  });

  return {
    provider: "youpi-pg",
    plan,
    paymentId: json.paymentId,
    orderId: json.orderId || orderId,
    amount: json.amount || amount,
    amountPaise: String(json.amountPaise || ""),
    currency: json.currency || env.youpiCurrency,
    status: json.status || "INITIATED",
    method,
    checkoutUrl,
  };
}

export async function fetchYoupiPaymentStatus(
  paymentId: string
): Promise<YoupiPaymentRecord> {
  const merchantKey = env.youpiMerchantKey || env.youpiWebhookSecret;
  const res = await fetch(
    `${env.youpiApiUrl}/api/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        "X-Merchant-Key": merchantKey,
      },
    }
  );
  const json = (await res.json().catch(() => ({}))) as Partial<YoupiPaymentRecord> & {
    error?: string;
    message?: string;
  };
  if (!res.ok || !json.paymentId) {
    throw new Error(
      json.message || json.error || `Unable to fetch YouPI-PG payment status (HTTP ${res.status})`
    );
  }
  return json as YoupiPaymentRecord;
}

export async function activateSubscriptionPlan(input: {
  userId: string;
  plan?: PaidPlanChoice;
  provider?: "youpi-pg" | "stripe" | "razorpay" | "admin-unlimited";
  customerId?: string | null;
  subscriptionId?: string | null;
  orderId?: string | null;
  paymentId?: string | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
}) {
  const targetPlan: PaidPlanChoice = input.plan === "STARTER" ? "STARTER" : "PRO";
  const periodEnd =
    input.currentPeriodEnd ?? new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
  const provider = input.provider ?? "youpi-pg";
  const amountUsdCents = targetPlan === "STARTER" ? 96 : 269;
  const targetStorage =
    targetPlan === "STARTER"
      ? env.starterWorkspaceStorageBytes
      : env.proWorkspaceStorageBytes;

  const subscription = await prisma.subscription.upsert({
    where: { userId: input.userId },
    update: {
      plan: targetPlan,
      pendingPlan: null,
      status: "ACTIVE",
      provider,
      amountUsdCents,
      ...(input.customerId !== undefined ? { providerCustomerId: input.customerId } : {}),
      ...(input.subscriptionId !== undefined
        ? { providerSubscriptionId: input.subscriptionId }
        : {}),
      ...(input.orderId !== undefined ? { providerOrderId: input.orderId } : {}),
      ...(input.paymentId !== undefined ? { providerPaymentId: input.paymentId } : {}),
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: Boolean(input.cancelAtPeriodEnd),
    },
    create: {
      userId: input.userId,
      plan: targetPlan,
      pendingPlan: null,
      status: "ACTIVE",
      provider,
      providerCustomerId: input.customerId ?? null,
      providerSubscriptionId: input.subscriptionId ?? null,
      providerOrderId: input.orderId ?? null,
      providerPaymentId: input.paymentId ?? null,
      amountUsdCents,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: Boolean(input.cancelAtPeriodEnd),
    },
  });

  await prisma.workspace
    .updateMany({
      where: { ownerId: input.userId },
      data: { storageQuotaBytes: targetStorage },
    })
    .catch(() => { });

  return subscription;
}

export async function activateProSubscription(input: {
  userId: string;
  provider?: "youpi-pg" | "stripe" | "razorpay" | "admin-unlimited";
  customerId?: string | null;
  subscriptionId?: string | null;
  orderId?: string | null;
  paymentId?: string | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
}) {
  return activateSubscriptionPlan({ ...input, plan: "PRO" });
}

export async function recordWebhookEventOnce(
  provider: "youpi-pg" | "stripe" | "razorpay",
  eventId: string,
  eventType: string
): Promise<boolean> {
  try {
    await prisma.paymentWebhookEvent.create({
      data: { provider, eventId, eventType },
    });
    return true;
  } catch {
    return false;
  }
}

export interface StripeInvoiceSummary {
  id: string;
  number: string | null;
  status: string;
  amountUsd: string;
  currency: string;
  plan: PaidPlanChoice;
  createdAt: string;
  dueDate: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
}

export async function recordStripeBillingAudit(input: {
  userId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  detail: Record<string, unknown>;
}) {
  try {
    const ws = await prisma.workspace.findFirst({
      where: { ownerId: input.userId },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (!ws) return;
    await prisma.auditLog.create({
      data: {
        workspaceId: ws.id,
        userId: input.userId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        detailJson: JSON.stringify(input.detail),
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}

function getStripePlanConfig(plan: PaidPlanChoice) {
  const isStarter = plan === "STARTER";
  const unitAmount = isStarter ? env.stripeStarterAmountCents : env.stripeProAmountCents;
  const priceId = isStarter ? env.stripeStarterPriceId : env.stripeProPriceId;
  const title = isStarter
    ? "AI Content Remover — Starter Creator (30 Days)"
    : "AI Content Remover — Pro Unlimited (30 Days)";
  const description = isStarter
    ? "20 images, 10 videos/Reels, 20 music & 20 document cleans per month, watermark removal, HD 2x & 4K Boost."
    : "Unlimited image, video, music, voice & document cleaning, watermark removal, 4K 60fps Boost & priority queue.";
  return { unitAmount, priceId, title, description };
}

export async function createStripeCheckoutSession(
  user: { id: string; email: string; name: string },
  plan: PaidPlanChoice = "PRO"
) {
  const stripe = getStripeClient();
  const { unitAmount, priceId, title, description } = getStripePlanConfig(plan);
  const customerId = await ensureStripeCustomer(stripe, user);
  const nonce = crypto.randomBytes(4).toString("hex");
  const idempotencyKey = `acr_cs_${user.id}_${plan}_${Math.floor(Date.now() / 5000)}_${nonce}`;

  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId
    ? { price: priceId, quantity: 1 }
    : {
        price_data: {
          currency: "usd",
          unit_amount: unitAmount,
          product_data: {
            name: title,
            description,
            metadata: { app: "aicontentremover", tier: plan },
          },
        },
        quantity: 1,
      };

  // Omit payment_method_types so Stripe Dynamic Payment Methods & Link optimize conversion automatically.
  // Use ui_mode: "hosted_page" (2026-11-18.endive) and disable Managed Payments when issuing direct Stripe Invoices.
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      ui_mode: "hosted_page",
      managed_payments: { enabled: false },
      customer: customerId,
      customer_update: {
        address: "auto",
        name: "auto",
      },
      billing_address_collection: "auto",
      client_reference_id: user.id,
      integration_identifier: "acr_checkout_hoste1a2",
      success_url: `${env.appUrl}/billing?checkout=return&provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.appUrl}/billing?checkout=canceled&provider=stripe`,
      line_items: [lineItem],
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: title,
          footer:
            "AI Content Remover (https://www.aicontentremover.in) — Digital software subscription. Instant access activated automatically.",
          metadata: {
            userId: user.id,
            email: user.email,
            plan,
            orderType: "checkout",
          },
        },
      },
      payment_intent_data: {
        metadata: {
          userId: user.id,
          email: user.email,
          plan,
        },
      },
      metadata: {
        userId: user.id,
        email: user.email,
        plan,
      },
    },
    { idempotencyKey }
  );

  if (!session.id || !session.url) {
    throw new Error("Stripe Checkout session creation did not return a hosted checkout URL.");
  }

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: {
      pendingPlan: plan,
      provider: "stripe",
      providerCustomerId: customerId,
      providerOrderId: session.id,
    },
    create: {
      userId: user.id,
      plan: "FREE",
      pendingPlan: plan,
      status: "INACTIVE",
      provider: "stripe",
      providerCustomerId: customerId,
      providerOrderId: session.id,
      amountUsdCents: unitAmount,
    },
  });

  return {
    provider: "stripe" as const,
    plan,
    paymentId: session.id,
    orderId: session.id,
    amount: (unitAmount / 100).toFixed(2),
    currency: "USD",
    status: "CREATED",
    checkoutUrl: session.url,
  };
}

export async function createStripePlanInvoice(
  user: { id: string; email: string; name: string },
  plan: PaidPlanChoice = "PRO"
): Promise<StripeInvoiceSummary> {
  const stripe = getStripeClient();
  const { unitAmount, priceId, title, description } = getStripePlanConfig(plan);
  const customerId = await ensureStripeCustomer(stripe, user);
  const batchKey = `${user.id}_${plan}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  await stripe.invoiceItems.create(
    {
      customer: customerId,
      ...(priceId
        ? { pricing: { price: priceId } }
        : {
            amount: unitAmount,
            currency: "usd",
            description: `${title} — ${description}`,
          }),
      description: title,
      metadata: {
        userId: user.id,
        email: user.email,
        plan,
      },
    },
    { idempotencyKey: `acr_invitem_${batchKey}` }
  );

  const draft = await stripe.invoices.create(
    {
      customer: customerId,
      collection_method: "send_invoice",
      days_until_due: 7,
      auto_advance: true,
      pending_invoice_items_behavior: "include",
      description: `${title} — Digital Software Access`,
      footer:
        "AI Content Remover (https://www.aicontentremover.in). Paying this hosted invoice unlocks your plan automatically with zero manual verification.",
      metadata: {
        userId: user.id,
        email: user.email,
        plan,
        orderType: "direct_invoice",
      },
    },
    { idempotencyKey: `acr_inv_${batchKey}` }
  );

  const finalized = await stripe.invoices.finalizeInvoice(draft.id);
  const sent = await stripe.invoices.sendInvoice(finalized.id).catch(() => finalized);

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: {
      pendingPlan: plan,
      provider: "stripe",
      providerCustomerId: customerId,
    },
    create: {
      userId: user.id,
      plan: "FREE",
      pendingPlan: plan,
      status: "INACTIVE",
      provider: "stripe",
      providerCustomerId: customerId,
      amountUsdCents: unitAmount,
    },
  });

  await recordStripeBillingAudit({
    userId: user.id,
    action: "STRIPE_INVOICE_CREATED",
    targetType: "invoice",
    targetId: sent.id,
    detail: {
      invoiceId: sent.id,
      number: sent.number ?? null,
      status: sent.status ?? "open",
      plan,
      amountUsd: ((sent.amount_due ?? unitAmount) / 100).toFixed(2),
      hostedInvoiceUrl: sent.hosted_invoice_url ?? null,
      invoicePdf: sent.invoice_pdf ?? null,
    },
  });

  return {
    id: sent.id,
    number: sent.number ?? null,
    status: sent.status ?? "open",
    amountUsd: ((sent.amount_due || unitAmount) / 100).toFixed(2),
    currency: (sent.currency || "usd").toUpperCase(),
    plan,
    createdAt: new Date((sent.created ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
    dueDate: sent.due_date ? new Date(sent.due_date * 1000).toISOString() : null,
    hostedInvoiceUrl: sent.hosted_invoice_url ?? null,
    invoicePdf: sent.invoice_pdf ?? null,
  };
}

export async function listUserStripeInvoices(
  userId: string
): Promise<StripeInvoiceSummary[]> {
  if (!env.stripeEnabled) return [];
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: { providerCustomerId: true, plan: true },
  });
  const customerId = sub?.providerCustomerId?.trim() || "";
  if (!customerId.startsWith("cus_")) {
    return [];
  }

  try {
    const stripe = getStripeClient();
    const list = await stripe.invoices.list({
      customer: customerId,
      limit: 12,
    });
    return list.data.map((inv) => {
      const metaPlan =
        inv.metadata?.plan === "STARTER" || inv.parent?.subscription_details?.metadata?.plan === "STARTER"
          ? "STARTER"
          : inv.metadata?.plan === "PRO" || inv.parent?.subscription_details?.metadata?.plan === "PRO"
            ? "PRO"
            : inv.amount_due > 0 && inv.amount_due <= env.stripeStarterAmountCents + 20
              ? "STARTER"
              : "PRO";
      return {
        id: inv.id,
        number: inv.number ?? null,
        status: inv.status ?? "open",
        amountUsd: ((inv.total || inv.amount_due || 0) / 100).toFixed(2),
        currency: (inv.currency || "usd").toUpperCase(),
        plan: metaPlan,
        createdAt: new Date(inv.created * 1000).toISOString(),
        dueDate: inv.due_date ? new Date(inv.due_date * 1000).toISOString() : null,
        hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
        invoicePdf: inv.invoice_pdf ?? null,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchStripeCheckoutSession(sessionId: string) {
  const stripe = getStripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["invoice", "payment_intent"],
  });
  return session;
}

export async function fetchStripeInvoiceById(invoiceId: string) {
  const stripe = getStripeClient();
  return stripe.invoices.retrieve(invoiceId);
}

export function verifyStripeWebhookSignature(input: {
  rawBody: string;
  signatureHeader: string;
  secret: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}): { valid: boolean; reason?: string } {
  const { rawBody, signatureHeader, secret } = input;
  if (!secret || !signatureHeader) {
    return { valid: false, reason: "Missing Stripe webhook secret or Stripe-Signature header" };
  }

  let timestamp = "";
  const v1Sigs: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [k, v] = part.split("=").map((s) => s.trim());
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) v1Sigs.push(v.toLowerCase());
  }

  const tsNum = Number(timestamp);
  const nowSec = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? 300;
  if (!timestamp || !Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > tolerance) {
    return { valid: false, reason: "Stripe webhook timestamp expired" };
  }

  const expected = computeHmacHex(`${timestamp}.${rawBody}`, secret).toLowerCase();
  if (!v1Sigs.some((sig) => timingSafeHexEqual(sig, expected))) {
    return { valid: false, reason: "Stripe webhook signature mismatch" };
  }
  return { valid: true };
}

export async function createRazorpayOrder(
  user: { id: string; email: string; name: string },
  plan: PaidPlanChoice = "PRO"
) {
  if (!env.razorpayEnabled) {
    throw new Error("Razorpay keys are not configured.");
  }

  const amountPaise =
    plan === "STARTER" ? env.razorpayStarterPaise : env.razorpayProPaise;
  const authToken = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`, "utf8").toString(
    "base64"
  );
  const receipt = `ACR_${plan}_${Date.now()}`;

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        userId: user.id,
        email: user.email,
        plan,
      },
    }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    error?: { description?: string };
  };

  if (!res.ok || !json.id) {
    throw new Error(json.error?.description || `Razorpay order creation failed (HTTP ${res.status})`);
  }

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: {
      pendingPlan: plan,
      provider: "razorpay",
      providerOrderId: json.id,
    },
    create: {
      userId: user.id,
      plan: "FREE",
      pendingPlan: plan,
      status: "INACTIVE",
      provider: "razorpay",
      providerOrderId: json.id,
      amountUsdCents: plan === "STARTER" ? 96 : 269,
    },
  });

  return {
    provider: "razorpay" as const,
    plan,
    paymentId: json.id,
    orderId: json.id,
    amount: ((json.amount ?? amountPaise) / 100).toFixed(2),
    amountPaise: String(json.amount ?? amountPaise),
    currency: json.currency || "INR",
    status: json.status || "created",
    razorpayKeyId: env.razorpayKeyId,
    userEmail: user.email,
    userName: user.name,
  };
}

export function verifyRazorpayPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  if (!input.secret || !input.orderId || !input.paymentId || !input.signature) {
    return false;
  }
  const expected = computeHmacHex(`${input.orderId}|${input.paymentId}`, input.secret).toLowerCase();
  return timingSafeHexEqual(input.signature.trim().toLowerCase(), expected);
}

export function verifyRazorpayWebhookSignature(input: {
  rawBody: string;
  signatureHeader: string;
  secret: string;
}): boolean {
  if (!input.secret || !input.signatureHeader) return false;
  const expected = computeHmacHex(input.rawBody, input.secret).toLowerCase();
  return timingSafeHexEqual(input.signatureHeader.trim().toLowerCase(), expected);
}
