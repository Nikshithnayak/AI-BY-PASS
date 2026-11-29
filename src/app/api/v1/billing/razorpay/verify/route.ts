import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  activateProSubscription,
  verifyRazorpayPaymentSignature,
} from "@/lib/billing/providers";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const VerifySchema = z.object({
  razorpay_payment_id: z.string().min(4),
  razorpay_order_id: z.string().min(4).optional(),
  razorpay_subscription_id: z.string().min(4).optional(),
  razorpay_signature: z.string().min(16),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  if (!env.razorpayEnabled) {
    return apiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay is not configured.");
  }

  const body = await req.json().catch(() => null);
  const parsed = VerifySchema.safeParse(body);
  if (
    !parsed.success ||
    (!parsed.data.razorpay_order_id && !parsed.data.razorpay_subscription_id)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Missing Razorpay payment signature fields.");
  }

  const valid = verifyRazorpayPaymentSignature({
    orderId: parsed.data.razorpay_order_id,
    subscriptionId: parsed.data.razorpay_subscription_id,
    paymentId: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
    secret: env.razorpayKeySecret,
  });

  if (!valid) {
    return apiError(400, "INVALID_SIGNATURE", "Invalid Razorpay payment signature.");
  }

  // Bind payment to the pending order/subscription created for this user
  const subRecord = await prisma.subscription.findUnique({
    where: { userId: auth.ctx.user.id },
  });
  const matchesOrder =
    parsed.data.razorpay_order_id &&
    subRecord?.providerOrderId === parsed.data.razorpay_order_id;
  const matchesSub =
    parsed.data.razorpay_subscription_id &&
    subRecord?.providerSubscriptionId === parsed.data.razorpay_subscription_id;

  if (!matchesOrder && !matchesSub) {
    return apiError(
      403,
      "PAYMENT_OWNERSHIP_MISMATCH",
      "Payment reference does not match your account checkout order."
    );
  }

  await activateProSubscription({
    userId: auth.ctx.user.id,
    provider: "razorpay",
    orderId: parsed.data.razorpay_order_id ?? subRecord?.providerOrderId ?? null,
    subscriptionId:
      parsed.data.razorpay_subscription_id ?? subRecord?.providerSubscriptionId ?? null,
    paymentId: parsed.data.razorpay_payment_id,
  });

  const billing = await getBillingAndQuotaSummary(auth.ctx.user.id);
  return NextResponse.json({ ok: true, billing });
}
