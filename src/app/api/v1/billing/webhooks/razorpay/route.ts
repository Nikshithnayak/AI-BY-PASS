import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  activateProSubscription,
  recordWebhookEventOnce,
  verifyRazorpayWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  if (!env.razorpayWebhookSecret) {
    return NextResponse.json(
      { error: "RAZORPAY_WEBHOOK_SECRET not configured" },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const sig = req.headers.get("x-razorpay-signature") || "";
  if (!verifyRazorpayWebhookSignature(rawBody, sig, env.razorpayWebhookSecret)) {
    return NextResponse.json({ error: "Invalid Razorpay signature" }, { status: 400 });
  }

  const payload = JSON.parse(rawBody) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          notes?: Record<string, string>;
        };
      };
      subscription?: {
        entity?: {
          id?: string;
          customer_id?: string;
          current_end?: number;
          notes?: Record<string, string>;
        };
      };
    };
  };

  const eventType = payload.event || "unknown";
  const eventHeaderId =
    req.headers.get("x-razorpay-event-id") ||
    crypto.createHash("sha256").update(rawBody).digest("hex");

  const firstSeen = await recordWebhookEventOnce(
    "razorpay",
    eventHeaderId,
    eventType
  );
  if (!firstSeen) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const payment = payload.payload?.payment?.entity;
  const sub = payload.payload?.subscription?.entity;
  const userId = sub?.notes?.userId || payment?.notes?.userId || "";

  if (
    eventType === "payment.captured" ||
    eventType === "order.paid" ||
    eventType === "subscription.activated" ||
    eventType === "subscription.charged"
  ) {
    let targetUserId = userId;
    if (!targetUserId && (sub?.id || payment?.order_id)) {
      const found = await prisma.subscription.findFirst({
        where: {
          OR: [
            ...(sub?.id ? [{ providerSubscriptionId: sub.id }] : []),
            ...(payment?.order_id ? [{ providerOrderId: payment.order_id }] : []),
          ],
        },
        select: { userId: true },
      });
      targetUserId = found?.userId || "";
    }

    if (targetUserId) {
      await activateProSubscription({
        userId: targetUserId,
        provider: "razorpay",
        customerId: sub?.customer_id ?? undefined,
        subscriptionId: sub?.id ?? undefined,
        orderId: payment?.order_id ?? undefined,
        paymentId: payment?.id ?? undefined,
        currentPeriodEnd: sub?.current_end
          ? new Date(sub.current_end * 1000)
          : undefined,
      });
    }
  } else if (
    eventType === "subscription.cancelled" ||
    eventType === "subscription.halted"
  ) {
    if (sub?.id) {
      await prisma.subscription.updateMany({
        where: { providerSubscriptionId: sub.id },
        data: { plan: "FREE", status: "CANCELED" },
      });
    }
  }

  return NextResponse.json({ received: true });
}
