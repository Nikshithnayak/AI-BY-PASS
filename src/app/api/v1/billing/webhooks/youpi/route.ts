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
  if (!env.youpiEnabled || !env.youpiWebhookSecret) {
    return NextResponse.json(
      { error: "YouPI-PG gateway is disabled or unconfigured" },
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
  } else if (targetUserId && eventType === "MANUAL_REVIEW") {
    const resolvedPlan = inferPaidPlanFromPayment({
      metaPlan: payload.metadata?.plan,
      pendingPlan: existingPendingPlan,
      amount: payload.amount,
    });
    const [user, workspace] = await Promise.all([
      prisma.user.findUnique({
        where: { id: targetUserId },
        select: { email: true, name: true },
      }),
      prisma.workspace.findFirst({
        where: { ownerId: targetUserId },
        select: { id: true },
      }),
    ]);

    await prisma.subscription.upsert({
      where: { userId: targetUserId },
      update: {
        pendingPlan: resolvedPlan,
        provider: "youpi-pg",
        ...(payload.orderId ? { providerOrderId: payload.orderId } : {}),
        ...(payload.paymentId ? { providerPaymentId: payload.paymentId } : {}),
      },
      create: {
        userId: targetUserId,
        plan: "FREE",
        pendingPlan: resolvedPlan,
        status: "INACTIVE",
        provider: "youpi-pg",
        providerOrderId: payload.orderId ?? null,
        providerPaymentId: payload.paymentId ?? null,
        amountUsdCents: resolvedPlan === "STARTER" ? 96 : 269,
      },
    });

    if (workspace) {
      await prisma.auditLog.create({
        data: {
          workspaceId: workspace.id,
          userId: targetUserId,
          action: "YOUPI_MANUAL_UTR_SUBMITTED",
          targetType: "Subscription",
          targetId: payload.paymentId ?? payload.orderId ?? targetUserId,
          detailJson: JSON.stringify({
            userId: targetUserId,
            email: user?.email || (typeof payload.metadata?.email === "string" ? payload.metadata.email : ""),
            plan: resolvedPlan,
            amount: payload.amount || (resolvedPlan === "STARTER" ? env.youpiStarterAmount : env.youpiProAmount),
            currency: payload.currency || env.youpiCurrency,
            orderId: payload.orderId || null,
            paymentId: payload.paymentId || null,
            utr: String(payload.utr || "").trim(),
            submittedAt: new Date().toISOString(),
          }),
        },
      });
    }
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
