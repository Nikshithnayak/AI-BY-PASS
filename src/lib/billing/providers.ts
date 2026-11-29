import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300
): boolean {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(",").map((s) => s.trim());
  let timestamp = "";
  const v1Sigs: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split("=");
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) v1Sigs.push(v);
  }

  const tsNum = Number(timestamp);
  if (!timestamp || !Number.isFinite(tsNum) || v1Sigs.length === 0) {
    return false;
  }
  if (Math.abs(nowUnixSeconds - tsNum) > toleranceSeconds) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  return v1Sigs.some((sig) => timingSafeHexEqual(expected, sig));
}

export function verifyRazorpayPaymentSignature(input: {
  orderId?: string;
  subscriptionId?: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  if (!input.paymentId || !input.signature || !input.secret) return false;
  const payload = input.subscriptionId
    ? `${input.paymentId}|${input.subscriptionId}`
    : input.orderId
      ? `${input.orderId}|${input.paymentId}`
      : "";
  if (!payload) return false;

  const expected = crypto
    .createHmac("sha256", input.secret)
    .update(payload)
    .digest("hex");

  return timingSafeHexEqual(expected, input.signature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  sigHeader: string,
  secret: string
): boolean {
  if (!sigHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return timingSafeHexEqual(expected, sigHeader.trim());
}

export async function createStripeCheckoutSession(user: {
  id: string;
  email: string;
}): Promise<{ id: string; url: string }> {
  const form = new URLSearchParams();
  form.set("mode", "subscription");
  form.set("client_reference_id", user.id);
  form.set("customer_email", user.email);
  form.set(
    "success_url",
    `${env.appUrl}/billing?checkout=success&provider=stripe&session_id={CHECKOUT_SESSION_ID}`
  );
  form.set("cancel_url", `${env.appUrl}/billing?checkout=canceled&provider=stripe`);
  form.set("metadata[userId]", user.id);
  form.set("subscription_data[metadata][userId]", user.id);

  if (env.stripePriceId) {
    form.set("line_items[0][price]", env.stripePriceId);
    form.set("line_items[0][quantity]", "1");
  } else {
    form.set("line_items[0][price_data][currency]", "usd");
    form.set("line_items[0][price_data][unit_amount]", "100");
    form.set("line_items[0][price_data][recurring][interval]", "month");
    form.set(
      "line_items[0][price_data][product_data][name]",
      "Ai Media Bypass Pro (Unlimited)"
    );
    form.set(
      "line_items[0][price_data][product_data][description]",
      "Unlimited daily image scrubs, exports, and FFmpeg video renders."
    );
    form.set("line_items[0][quantity]", "1");
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  const json = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !json.id || !json.url) {
    throw new Error(json?.error?.message || "Failed to initialize Stripe Checkout session");
  }
  return { id: json.id, url: json.url };
}

export async function fetchStripeCheckoutSession(sessionId: string) {
  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=subscription`,
    {
      headers: { Authorization: `Bearer ${env.stripeSecretKey}` },
    }
  );
  const json = (await res.json()) as {
    id?: string;
    payment_status?: string;
    status?: string;
    client_reference_id?: string | null;
    customer?: string | null;
    metadata?: Record<string, string>;
    subscription?:
      | string
      | {
          id?: string;
          status?: string;
          current_period_end?: number;
          cancel_at_period_end?: boolean;
        };
    error?: { message?: string };
  };
  if (!res.ok || !json.id) {
    throw new Error(json?.error?.message || "Unable to verify Stripe Checkout session");
  }
  return json;
}

export async function createStripePortalSession(customerId: string): Promise<string> {
  const form = new URLSearchParams();
  form.set("customer", customerId);
  form.set("return_url", `${env.appUrl}/billing`);

  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  const json = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !json.url) {
    throw new Error(json?.error?.message || "Unable to open Stripe Billing Portal");
  }
  return json.url;
}

export async function createRazorpayCheckout(user: {
  id: string;
  email: string;
  name: string;
}): Promise<{
  provider: "razorpay";
  mode: "subscription" | "order";
  keyId: string;
  orderId?: string;
  subscriptionId?: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
}> {
  const authHeader = `Basic ${Buffer.from(
    `${env.razorpayKeyId}:${env.razorpayKeySecret}`
  ).toString("base64")}`;

  if (env.razorpayPlanId) {
    const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: env.razorpayPlanId,
        total_count: 120,
        quantity: 1,
        customer_notify: 1,
        notes: {
          userId: user.id,
          email: user.email,
        },
      }),
    });
    const sub = (await res.json()) as {
      id?: string;
      error?: { description?: string };
    };
    if (!res.ok || !sub.id) {
      throw new Error(sub?.error?.description || "Failed to create Razorpay subscription");
    }

    await prisma.subscription.upsert({
      where: { userId: user.id },
      update: {
        provider: "razorpay",
        providerSubscriptionId: sub.id,
      },
      create: {
        userId: user.id,
        plan: "FREE",
        status: "INACTIVE",
        provider: "razorpay",
        providerSubscriptionId: sub.id,
      },
    });

    return {
      provider: "razorpay",
      mode: "subscription",
      keyId: env.razorpayKeyId,
      subscriptionId: sub.id,
      amount: env.razorpayAmount,
      currency: env.razorpayCurrency,
      name: "Ai Media Bypass Pro",
      description: "$1/month unlimited media processing",
      prefill: { name: user.name, email: user.email },
    };
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: env.razorpayAmount,
      currency: env.razorpayCurrency,
      receipt: `amb_${user.id.slice(-8)}_${Date.now()}`,
      notes: {
        userId: user.id,
        email: user.email,
        plan: "PRO_MONTHLY",
      },
    }),
  });
  const order = (await res.json()) as {
    id?: string;
    amount?: number;
    currency?: string;
    error?: { description?: string };
  };
  if (!res.ok || !order.id) {
    throw new Error(order?.error?.description || "Failed to create Razorpay order");
  }

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: {
      provider: "razorpay",
      providerOrderId: order.id,
    },
    create: {
      userId: user.id,
      plan: "FREE",
      status: "INACTIVE",
      provider: "razorpay",
      providerOrderId: order.id,
    },
  });

  return {
    provider: "razorpay",
    mode: "order",
    keyId: env.razorpayKeyId,
    orderId: order.id,
    amount: order.amount ?? env.razorpayAmount,
    currency: order.currency ?? env.razorpayCurrency,
    name: "Ai Media Bypass Pro",
    description: "30-day Pro access (Unlimited image & video exports)",
    prefill: { name: user.name, email: user.email },
  };
}

export async function activateProSubscription(input: {
  userId: string;
  provider: "stripe" | "razorpay";
  customerId?: string | null;
  subscriptionId?: string | null;
  orderId?: string | null;
  paymentId?: string | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
}) {
  const periodEnd =
    input.currentPeriodEnd ?? new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
  return prisma.subscription.upsert({
    where: { userId: input.userId },
    update: {
      plan: "PRO",
      status: "ACTIVE",
      provider: input.provider,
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
      plan: "PRO",
      status: "ACTIVE",
      provider: input.provider,
      providerCustomerId: input.customerId ?? null,
      providerSubscriptionId: input.subscriptionId ?? null,
      providerOrderId: input.orderId ?? null,
      providerPaymentId: input.paymentId ?? null,
      amountUsdCents: 100,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: Boolean(input.cancelAtPeriodEnd),
    },
  });
}

export async function recordWebhookEventOnce(
  provider: "stripe" | "razorpay",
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
