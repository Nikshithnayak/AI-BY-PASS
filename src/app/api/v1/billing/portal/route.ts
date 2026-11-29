import { NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { createStripePortalSession } from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  if (!env.stripeEnabled) {
    return apiError(503, "GATEWAY_NOT_CONFIGURED", "Stripe is not configured.");
  }

  const sub = await prisma.subscription.findUnique({
    where: { userId: auth.ctx.user.id },
  });
  if (!sub?.providerCustomerId || sub.provider !== "stripe") {
    return apiError(
      400,
      "NO_STRIPE_CUSTOMER",
      "No Stripe customer record is linked to this account yet."
    );
  }

  try {
    const portalUrl = await createStripePortalSession(sub.providerCustomerId);
    return NextResponse.json({ portalUrl });
  } catch (err) {
    return apiError(
      502,
      "PORTAL_ERROR",
      err instanceof Error ? err.message : "Could not create portal session"
    );
  }
}
