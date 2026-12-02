import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { createStripePlanInvoice } from "@/lib/billing/providers";
import { env } from "@/lib/env";

const CreateInvoiceSchema = z.object({
  plan: z.enum(["STARTER", "PRO"]).optional().default("PRO"),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!env.stripeEnabled) {
    return apiError(
      503,
      "GATEWAY_NOT_CONFIGURED",
      "Stripe Invoicing requires STRIPE_SECRET_KEY in server configuration."
    );
  }

  const rawBody = await req.json().catch(() => ({}));
  const parsed = CreateInvoiceSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid invoice plan selection.");
  }

  try {
    const invoice = await createStripePlanInvoice(auth.ctx.user, parsed.data.plan);
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    return apiError(
      502,
      "STRIPE_INVOICE_ERROR",
      err instanceof Error ? err.message : "Failed to generate Stripe invoice."
    );
  }
}
