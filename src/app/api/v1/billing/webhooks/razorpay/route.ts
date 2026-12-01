import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  recordWebhookEventOnce,
  verifyRazorpayWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  const secret = env.razorpayWebhookSecret || env.razorpayKeySecret;
  if (!secret) {
    return apiError(503, "WEBHOOK_NOT_CONFIGURED", "RAZORPAY_WEBHOOK_SECRET is not set.");
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get("x-razorpay-signature") || "";

  if (!verifyRazorpayWebhookSignature({ rawBody, signatureHeader: sigHeader, secret })) {
    return apiError(401, "INVALID_SIGNATURE", "Invalid Razorpay webhook signature");
  }

  const payload = JSON.parse(rawBody) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          notes?: Record<string, string>;
        };
      };
      order?: {
        entity?: {
          id?: string;
          amount?: number;
          notes?: Record<string, string>;
        };
      };
    };
  };

  const eventName = payload.event || "unknown";
  const paymentEntity = payload.payload?.payment?.entity;
  const orderEntity = payload.payload?.order?.entity;
  const orderId = paymentEntity?.order_id || orderEntity?.id || "";
  const paymentId = paymentEntity?.id || "";
  const deliveryId =
    req.headers.get("x-razorpay-event-id") ||
    `${eventName}:${paymentId || orderId || Date.now()}`;

  const firstTime = await recordWebhookEventOnce("razorpay", deliveryId, eventName);
  if (!firstTime) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (eventName === "payment.captured" || eventName === "order.paid") {
    const notes = paymentEntity?.notes || orderEntity?.notes || {};
    const sub = orderId
      ? await prisma.subscription.findFirst({ where: { providerOrderId: orderId } })
      : null;
    const userId = notes.userId || sub?.userId;
    if (userId) {
      const amountNum = Number(paymentEntity?.amount ?? orderEntity?.amount ?? 0);
      const inferredStarter =
        notes.plan === "STARTER" ||
        sub?.pendingPlan === "STARTER" ||
        (amountNum > 0 && amountNum <= 15000);
      await activateSubscriptionPlan({
        userId,
        plan: inferredStarter ? "STARTER" : "PRO",
        provider: "razorpay",
        orderId: orderId || sub?.providerOrderId || null,
        paymentId: paymentId || null,
      });
    }
  }

  return NextResponse.json({ received: true });
}
