import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { createYoupiCheckoutSession } from "@/lib/billing/providers";
import { env } from "@/lib/env";

const CheckoutSchema = z.object({
  provider: z.enum(["youpi-pg"]).optional().default("youpi-pg"),
  plan: z.enum(["STARTER", "PRO"]).optional().default("PRO"),
  method: z.enum(["UPI", "MANUAL_UPI"]).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => ({}));
  const parsed = CheckoutSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid YouPI-PG checkout parameters.");
  }

  if (!env.youpiEnabled) {
    return apiError(
      503,
      "GATEWAY_NOT_CONFIGURED",
      "YouPI-PG keys (YOUPI_API_URL, YOUPI_MERCHANT_ID, YOUPI_MERCHANT_KEY) are not configured on the server yet."
    );
  }

  try {
    const session = await createYoupiCheckoutSession(auth.ctx.user, {
      plan: parsed.data.plan,
      method: parsed.data.method,
    });
    return NextResponse.json(session);
  } catch (err) {
    return apiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      err instanceof Error ? err.message : "YouPI-PG checkout request failed"
    );
  }
}
