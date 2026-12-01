import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  createRazorpayOrder,
  createStripeCheckoutSession,
  createYoupiCheckoutSession,
} from "@/lib/billing/providers";
import { env } from "@/lib/env";

const CheckoutSchema = z.object({
  provider: z
    .enum(["youpi-pg", "stripe", "razorpay"])
    .optional()
    .default("youpi-pg"),
  plan: z.enum(["STARTER", "PRO"]).optional().default("PRO"),
  method: z.enum(["UPI", "MANUAL_UPI"]).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => ({}));
  const parsed = CheckoutSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid payment checkout parameters.");
  }

  const { provider, plan, method } = parsed.data;

  try {
    if (provider === "stripe") {
      if (!env.stripeEnabled) {
        return apiError(
          503,
          "GATEWAY_NOT_CONFIGURED",
          "Stripe checkout requires STRIPE_SECRET_KEY in server variables."
        );
      }
      const session = await createStripeCheckoutSession(auth.ctx.user, plan);
      return NextResponse.json(session);
    }

    if (provider === "razorpay") {
      if (!env.razorpayEnabled) {
        return apiError(
          503,
          "GATEWAY_NOT_CONFIGURED",
          "Razorpay checkout requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server variables."
        );
      }
      const order = await createRazorpayOrder(auth.ctx.user, plan);
      return NextResponse.json(order);
    }

    if (!env.youpiEnabled) {
      return apiError(
        503,
        "GATEWAY_NOT_CONFIGURED",
        "YouPI-PG keys (YOUPI_API_URL, YOUPI_MERCHANT_ID, YOUPI_MERCHANT_KEY) are not configured on the server yet."
      );
    }

    const session = await createYoupiCheckoutSession(auth.ctx.user, {
      plan,
      method,
    });
    return NextResponse.json(session);
  } catch (err) {
    return apiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      err instanceof Error ? err.message : `${provider} checkout request failed`
    );
  }
}
