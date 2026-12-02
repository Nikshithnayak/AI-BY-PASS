import { NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { listUserStripeInvoices } from "@/lib/billing/providers";
import { env } from "@/lib/env";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const invoices = env.stripeEnabled
      ? await listUserStripeInvoices(auth.ctx.user.id)
      : [];
    return NextResponse.json({ invoices });
  } catch (err) {
    return apiError(
      502,
      "STRIPE_INVOICE_LIST_ERROR",
      err instanceof Error ? err.message : "Failed to load Stripe invoices."
    );
  }
}
