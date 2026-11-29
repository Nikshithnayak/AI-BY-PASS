import { NextRequest, NextResponse } from "next/server";
import {
  activateProSubscription,
  recordWebhookEventOnce,
  verifyStripeWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  if (!env.stripeWebhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET not configured" },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature") || "";
  if (!verifyStripeWebhookSignature(rawBody, sig, env.stripeWebhookSecret)) {
    return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
  }

  const event = JSON.parse(rawBody) as {
    id?: string;
    type?: string;
    data?: {
      object?: {
        id?: string;
        client_reference_id?: string | null;
        customer?: string | null;
        subscription?: string | null;
        status?: string;
        current_period_end?: number;
        cancel_at_period_end?: boolean;
        metadata?: Record<string, string>;
      };
    };
  };

  if (!event.id || !event.type) {
    return NextResponse.json({ error: "Malformed event" }, { status: 400 });
  }

  const firstSeen = await recordWebhookEventOnce("stripe", event.id, event.type);
  if (!firstSeen) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const obj = event.data?.object || {};
  const userId = obj.client_reference_id || obj.metadata?.userId || "";

  if (event.type === "checkout.session.completed" && userId) {
    await activateProSubscription({
      userId,
      provider: "stripe",
      customerId: obj.customer ?? null,
      subscriptionId: obj.subscription ?? null,
    });
  } else if (
    event.type === "customer.subscription.updated" ||
    event.type === "invoice.paid"
  ) {
    const subId = obj.subscription || obj.id || null;
    if (subId) {
      const existing = await prisma.subscription.findFirst({
        where: {
          OR: [
            ...(userId ? [{ userId }] : []),
            { providerSubscriptionId: subId },
            ...(obj.customer ? [{ providerCustomerId: obj.customer }] : []),
          ],
        },
      });
      if (existing) {
        const active = !obj.status || obj.status === "active" || obj.status === "trialing";
        await prisma.subscription.update({
          where: { id: existing.id },
          data: {
            plan: active ? "PRO" : "FREE",
            status: active ? "ACTIVE" : "PAST_DUE",
            ...(obj.current_period_end
              ? { currentPeriodEnd: new Date(obj.current_period_end * 1000) }
              : {}),
            cancelAtPeriodEnd: Boolean(obj.cancel_at_period_end),
          },
        });
      }
    }
  } else if (event.type === "customer.subscription.deleted") {
    const subId = obj.id || obj.subscription || null;
    if (subId) {
      await prisma.subscription.updateMany({
        where: { providerSubscriptionId: subId },
        data: { plan: "FREE", status: "CANCELED", cancelAtPeriodEnd: false },
      });
    }
  }

  return NextResponse.json({ received: true });
}
