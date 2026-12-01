import crypto from "node:crypto";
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
  provider?: "youpi-pg";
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
    .catch(() => {});

  return subscription;
}

export async function activateProSubscription(input: {
  userId: string;
  provider?: "youpi-pg";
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
  provider: "youpi-pg",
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
