import crypto from "node:crypto";
import type Stripe from "stripe";
import { ensureStripeCustomer, getStripeClient } from "@/lib/billing/stripe-client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export type PaidPlanChoice = "STARTER" | "PRO";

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

/**
 * Infers the target paid tier from Stripe metadata, amount_total, or pending plan.
 */
export function inferPaidPlanFromPayment(input: {
  metaPlan?: unknown;
  pendingPlan?: string | null;
  amountCents?: number | null;
}): PaidPlanChoice {
  const metaRaw =
    typeof input.metaPlan === "string" ? input.metaPlan.trim().toUpperCase() : "";
  if (metaRaw === "STARTER" || metaRaw === "STARTER_MONTHLY") return "STARTER";
  if (metaRaw === "PRO" || metaRaw === "PRO_MONTHLY") return "PRO";

  if (
    typeof input.amountCents === "number" &&
    input.amountCents > 0 &&
    Math.abs(input.amountCents - env.stripeStarterAmountCents) <
      Math.abs(input.amountCents - env.stripeProAmountCents)
  ) {
    return "STARTER";
  }

  return input.pendingPlan === "STARTER" ? "STARTER" : "PRO";
}

/**
 * Activates a Starter or Pro subscription and updates the workspace storage quota.
 */
export async function activateSubscriptionPlan(input: {
  userId: string;
  plan?: PaidPlanChoice;
  provider?: "stripe" | "admin-unlimited";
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
  const provider = input.provider ?? "stripe";
  const amountUsdCents =
    targetPlan === "STARTER" ? env.stripeStarterAmountCents : env.stripeProAmountCents;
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
  provider?: "stripe" | "admin-unlimited";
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
  provider: "stripe",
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

/**
 * Creates a hosted Stripe Checkout payment session with no invoice generation.
 */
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

export async function fetchStripeCheckoutSession(sessionId: string) {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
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
