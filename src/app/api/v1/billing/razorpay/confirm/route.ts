import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  verifyRazorpayPaymentSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const RazorpayConfirmSchema = z.object({
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
  plan: z.enum(["STARTER", "PRO"]).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!env.razorpayEnabled) {
    return apiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay keys are not configured.");
  }

  const body = await req.json().catch(() => null);
  const parsed = RazorpayConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Missing Razorpay payment signature fields.");
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const sub = await prisma.subscription.findUnique({
    where: { userId: auth.ctx.user.id },
  });

  if (!sub || sub.providerOrderId !== razorpay_order_id) {
    return apiError(403, "ORDER_MISMATCH", "Razorpay order does not match your account session.");
  }

  const valid = verifyRazorpayPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    secret: env.razorpayKeySecret,
  });
  if (!valid) {
    return apiError(401, "INVALID_SIGNATURE", "Razorpay payment signature verification failed.");
  }

  const plan =
    parsed.data.plan === "STARTER" || sub.pendingPlan === "STARTER" ? "STARTER" : "PRO";

  const updated = await activateSubscriptionPlan({
    userId: auth.ctx.user.id,
    plan,
    provider: "razorpay",
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
  });

  return NextResponse.json({
    activated: true,
    plan: updated.plan,
    status: updated.status,
    provider: updated.provider,
    currentPeriodEnd: updated.currentPeriodEnd?.toISOString() ?? null,
  });
}
