import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  createRazorpayCheckout,
  createStripeCheckoutSession,
} from "@/lib/billing/providers";
import { env } from "@/lib/env";

const CheckoutSchema = z.object({
  provider: z.enum(["stripe", "razorpay"]),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Select either Stripe or Razorpay.");
  }

  try {
    if (parsed.data.provider === "stripe") {
      if (!env.stripeEnabled) {
        return apiError(
          503,
          "GATEWAY_NOT_CONFIGURED",
          "Stripe keys (STRIPE_SECRET_KEY) are not configured on the server yet."
        );
      }
      const session = await createStripeCheckoutSession(auth.ctx.user);
      return NextResponse.json({
        provider: "stripe",
        sessionId: session.id,
        checkoutUrl: session.url,
      });
    }

    if (!env.razorpayEnabled) {
      return apiError(
        503,
        "GATEWAY_NOT_CONFIGURED",
        "Razorpay keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are not configured on the server yet."
      );
    }

    const rzp = await createRazorpayCheckout(auth.ctx.user);
    return NextResponse.json(rzp);
  } catch (err) {
    return apiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      err instanceof Error ? err.message : "Payment gateway request failed"
    );
  }
}
