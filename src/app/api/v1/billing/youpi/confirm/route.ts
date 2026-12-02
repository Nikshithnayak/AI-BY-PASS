import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  fetchYoupiPaymentStatus,
  inferPaidPlanFromPayment,
  isYoupiPaidOutcome,
} from "@/lib/billing/providers";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const ConfirmSchema = z.object({
  paymentId: z.string().min(4).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  if (!env.youpiEnabled) {
    return apiError(
      503,
      "GATEWAY_NOT_CONFIGURED",
      "YouPI-PG is not configured."
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ConfirmSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid paymentId format.");
  }

  const subRecord = await prisma.subscription.findUnique({
    where: { userId: auth.ctx.user.id },
  });

  if (
    subRecord &&
    subRecord.status === "ACTIVE" &&
    (subRecord.plan === "STARTER" || subRecord.plan === "PRO")
  ) {
    const billing = await getBillingAndQuotaSummary(auth.ctx.user.id);
    return NextResponse.json({
      ok: true,
      plan: subRecord.plan,
      status: "ACTIVE",
      billing,
    });
  }

  const targetPaymentId = parsed.data.paymentId || subRecord?.providerPaymentId || "";
  if (!targetPaymentId) {
    return apiError(
      400,
      "NO_PENDING_PAYMENT",
      "No pending YouPI-PG payment session found for this account."
    );
  }

  try {
    const payment = await fetchYoupiPaymentStatus(targetPaymentId);
    const metaUserId =
      typeof payment.metadata?.userId === "string" ? payment.metadata.userId : "";
    const matchesOwner =
      metaUserId === auth.ctx.user.id ||
      subRecord?.providerPaymentId === payment.paymentId ||
      subRecord?.providerOrderId === payment.orderId;

    if (!matchesOwner) {
      return apiError(
        403,
        "PAYMENT_OWNERSHIP_MISMATCH",
        "Payment session belongs to another account."
      );
    }

    const paid = isYoupiPaidOutcome({
      eventOrStatus: payment.status,
      settlementState: payment.settlementState,
      acceptObservedSuccess: env.youpiAcceptObservedSuccess,
    });

    if (!paid) {
      const detail =
        payment.status === "MANUAL_REVIEW"
          ? "UTR submitted! Waiting for admin bank verification (or click Verify after approval)."
          : payment.status === "OBSERVED_SUCCESS"
            ? "Payment alert observed; waiting for YouPI-PG statement reconciliation (or enable YOUPI_ACCEPT_OBSERVED_SUCCESS=true)."
            : `YouPI-PG payment status is ${payment.status}. Complete payment on the checkout page first.`;
      return NextResponse.json(
        {
          ok: false,
          status: payment.status,
          settlementState: payment.settlementState ?? null,
          error: {
            code: "PAYMENT_PENDING",
            message: detail,
          },
        },
        { status: 409 }
      );
    }

    const resolvedPlan = inferPaidPlanFromPayment({
      metaPlan: payment.metadata?.plan,
      pendingPlan: subRecord?.pendingPlan,
      amount: payment.amount,
    });

    await activateSubscriptionPlan({
      userId: auth.ctx.user.id,
      plan: resolvedPlan,
      provider: "youpi-pg",
      orderId: payment.orderId,
      paymentId: payment.paymentId,
    });

    const billing = await getBillingAndQuotaSummary(auth.ctx.user.id);
    return NextResponse.json({
      ok: true,
      plan: resolvedPlan,
      status: payment.status,
      billing,
    });
  } catch (err) {
    return apiError(
      422,
      "YOUPI_VERIFY_FAILED",
      err instanceof Error ? err.message : "Could not verify YouPI-PG payment"
    );
  }
}
