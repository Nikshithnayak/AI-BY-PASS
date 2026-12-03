import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { createStripeCheckoutSession } from "@/lib/billing/providers";
import { env } from "@/lib/env";

const CheckoutSchema = z.object({
  provider: z.literal("stripe").optional().default("stripe"),
  plan: z.enum(["STARTER", "PRO"]).optional().default("PRO"),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => ({}));
  const parsed = CheckoutSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid payment checkout parameters.");
  }

  if (!env.stripeEnabled) {
    return apiError(
      503,
      "GATEWAY_NOT_CONFIGURED",
      "Stripe checkout requires STRIPE_SECRET_KEY in server variables."
    );
  }

  try {
    const session = await createStripeCheckoutSession(auth.ctx.user, parsed.data.plan);
    return NextResponse.json(session);
  } catch (err) {
    return apiError(
      422,
      "PAYMENT_GATEWAY_ERROR",
      err instanceof Error ? err.message : "Stripe checkout request failed"
    );
  }
}
