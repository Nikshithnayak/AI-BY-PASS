import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  activateProSubscription,
  fetchStripeCheckoutSession,
} from "@/lib/billing/providers";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { env } from "@/lib/env";

const ConfirmSchema = z.object({
  sessionId: z.string().min(8),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  if (!env.stripeEnabled) {
    return apiError(503, "GATEWAY_NOT_CONFIGURED", "Stripe is not configured.");
  }

  const body = await req.json().catch(() => null);
  const parsed = ConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Missing Stripe session ID.");
  }

  try {
    const session = await fetchStripeCheckoutSession(parsed.data.sessionId);
    const ownerId = session.client_reference_id || session.metadata?.userId;
    if (ownerId && ownerId !== auth.ctx.user.id) {
      return apiError(403, "FORBIDDEN", "Checkout session belongs to another user.");
    }

    const subObj =
      typeof session.subscription === "object" && session.subscription
        ? session.subscription
        : null;
    const paid =
      session.payment_status === "paid" ||
      subObj?.status === "active" ||
      subObj?.status === "trialing";

    if (!paid) {
      return apiError(
        409,
        "PAYMENT_PENDING",
        "Stripe has not confirmed payment for this checkout session yet."
      );
    }

    await activateProSubscription({
      userId: auth.ctx.user.id,
      provider: "stripe",
      customerId: session.customer ?? null,
      subscriptionId:
        typeof session.subscription === "string"
          ? session.subscription
          : subObj?.id ?? null,
      currentPeriodEnd: subObj?.current_period_end
        ? new Date(subObj.current_period_end * 1000)
        : null,
      cancelAtPeriodEnd: Boolean(subObj?.cancel_at_period_end),
    });

    const billing = await getBillingAndQuotaSummary(auth.ctx.user.id);
    return NextResponse.json({ ok: true, billing });
  } catch (err) {
    return apiError(
      502,
      "STRIPE_VERIFY_FAILED",
      err instanceof Error ? err.message : "Could not verify Stripe session"
    );
  }
}
