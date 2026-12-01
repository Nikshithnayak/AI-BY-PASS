import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  recordWebhookEventOnce,
  verifyStripeWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  if (!env.stripeWebhookSecret) {
    return apiError(503, "WEBHOOK_NOT_CONFIGURED", "STRIPE_WEBHOOK_SECRET is not set.");
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get("stripe-signature") || "";

  const verified = verifyStripeWebhookSignature({
    rawBody,
    signatureHeader: sigHeader,
    secret: env.stripeWebhookSecret,
  });
  if (!verified.valid) {
    return apiError(401, "INVALID_SIGNATURE", verified.reason || "Invalid Stripe signature");
  }

  const event = JSON.parse(rawBody) as {
    id?: string;
    type?: string;
    data?: {
      object?: {
        id?: string;
        payment_status?: string;
        client_reference_id?: string | null;
        payment_intent?: string | null;
        customer?: string | null;
        metadata?: Record<string, string>;
      };
    };
  };

  if (!event.id || !event.type) {
    return apiError(400, "INVALID_PAYLOAD", "Malformed Stripe webhook event");
  }

  const firstTime = await recordWebhookEventOnce("stripe", event.id, event.type);
  if (!firstTime) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const obj = event.data?.object;
    if (obj?.payment_status === "paid" || obj?.id) {
      const sub = obj.id
        ? await prisma.subscription.findFirst({ where: { providerOrderId: obj.id } })
        : null;
      const userId = obj.metadata?.userId || obj.client_reference_id || sub?.userId;
      if (userId) {
        const plan =
          obj.metadata?.plan === "STARTER" || sub?.pendingPlan === "STARTER"
            ? "STARTER"
            : "PRO";
        await activateSubscriptionPlan({
          userId,
          plan,
          provider: "stripe",
          customerId: obj.customer ?? null,
          orderId: obj.id ?? null,
          paymentId: obj.payment_intent ?? obj.id ?? null,
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}
