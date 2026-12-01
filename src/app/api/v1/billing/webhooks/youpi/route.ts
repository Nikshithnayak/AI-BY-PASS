import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  activateSubscriptionPlan,
  inferPaidPlanFromPayment,
  isYoupiPaidOutcome,
  recordWebhookEventOnce,
  verifyYoupiWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  if (!env.youpiWebhookSecret) {
    return NextResponse.json(
      { error: "YOUPI_WEBHOOK_SECRET not configured" },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-gateway-signature") || "";
  const signatureV2 = req.headers.get("x-gateway-signature-v2");
  const timestamp = req.headers.get("x-gateway-timestamp");
  const deliveryIdHeader = req.headers.get("x-gateway-delivery-id");

  const verified = verifyYoupiWebhookSignature({
    rawBody,
    signatureHeader: signature,
    secret: env.youpiWebhookSecret,
    signatureV2Header: signatureV2,
    timestampHeader: timestamp,
    deliveryIdHeader,
  });

  if (!verified.valid || !verified.payload) {
    return NextResponse.json(
      { error: verified.reason || "Invalid YouPI-PG webhook signature" },
      { status: 400 }
    );
  }

  const payload = verified.payload;
  const eventType =
    payload.event || req.headers.get("x-gateway-event") || "unknown";
  const dedupeId =
    payload.deliveryId ||
    deliveryIdHeader ||
    crypto.createHash("sha256").update(rawBody).digest("hex");

  const firstSeen = await recordWebhookEventOnce("youpi-pg", dedupeId, eventType);
  if (!firstSeen) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const metaUserId =
    typeof payload.metadata?.userId === "string" ? payload.metadata.userId : "";
  let targetUserId = metaUserId;

  let existingPendingPlan: string | null = null;
  if (payload.paymentId || payload.orderId || targetUserId) {
    const existing = await prisma.subscription.findFirst({
      where: targetUserId
        ? { userId: targetUserId }
        : {
            OR: [
              ...(payload.paymentId ? [{ providerPaymentId: payload.paymentId }] : []),
              ...(payload.orderId ? [{ providerOrderId: payload.orderId }] : []),
            ],
          },
      select: { userId: true, pendingPlan: true },
    });
    if (!targetUserId) {
      targetUserId = existing?.userId || "";
    }
    existingPendingPlan = existing?.pendingPlan ?? null;
  }

  if (
    targetUserId &&
    isYoupiPaidOutcome({
      eventOrStatus: eventType,
      settlementState: payload.settlementState,
      acceptObservedSuccess: env.youpiAcceptObservedSuccess,
    })
  ) {
    const resolvedPlan = inferPaidPlanFromPayment({
      metaPlan: payload.metadata?.plan,
      pendingPlan: existingPendingPlan,
      amount: payload.amount,
    });
    await activateSubscriptionPlan({
      userId: targetUserId,
      plan: resolvedPlan,
      provider: "youpi-pg",
      orderId: payload.orderId ?? undefined,
      paymentId: payload.paymentId ?? undefined,
    });
  } else if (
    targetUserId &&
    (eventType === "FAILED" || eventType === "EXPIRED" || eventType === "CANCELLED")
  ) {
    await prisma.subscription.updateMany({
      where: {
        userId: targetUserId,
        plan: "FREE",
        status: { not: "ACTIVE" },
      },
      data: {
        status: eventType === "CANCELLED" ? "CANCELED" : "INACTIVE",
      },
    });
  }

  return NextResponse.json({ received: true });
}
