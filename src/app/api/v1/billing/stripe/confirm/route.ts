import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  fetchStripeCheckoutSession,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const ConfirmStripeSchema = z.object({
  sessionId: z.string().min(5).optional(),
});

function extractId(
  value: string | { id?: string | null } | null | undefined
): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return typeof value.id === "string" ? value.id : null;
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!env.stripeEnabled) {
    return apiError(503, "GATEWAY_NOT_CONFIGURED", "Stripe keys are not configured.");
  }

  const rawBody = await req.json().catch(() => ({}));
  const parsed = ConfirmStripeSchema.safeParse(rawBody ?? {});
  const sub = await prisma.subscription.findUnique({
    where: { userId: auth.ctx.user.id },
  });

  const sessionId =
    parsed.success && parsed.data.sessionId
      ? parsed.data.sessionId.trim()
      : sub?.provider === "stripe"
        ? sub.providerOrderId || ""
        : "";

  if (!sessionId) {
    return apiError(400, "MISSING_SESSION_ID", "No Stripe Checkout session ID found.");
  }

  try {
    const session = await fetchStripeCheckoutSession(sessionId);
    const belongsToUser =
      session.client_reference_id === auth.ctx.user.id ||
      session.metadata?.userId === auth.ctx.user.id ||
      sub?.providerOrderId === sessionId;

    if (!belongsToUser) {
      return apiError(403, "FORBIDDEN", "This Stripe session does not belong to your account.");
    }

    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      return apiError(
        409,
        "PAYMENT_PENDING",
        `Stripe payment is ${session.payment_status || session.status || "incomplete"}.`
      );
    }

    const plan =
      session.metadata?.plan === "STARTER" || sub?.pendingPlan === "STARTER"
        ? "STARTER"
        : "PRO";

    const customerId = extractId(session.customer);
    const paymentId = extractId(session.payment_intent) ?? session.id ?? sessionId;
    const invoiceObj =
      session.invoice && typeof session.invoice === "object" ? session.invoice : null;

    const updated = await activateSubscriptionPlan({
      userId: auth.ctx.user.id,
      plan,
      provider: "stripe",
      customerId,
      orderId: session.id ?? sessionId,
      paymentId,
    });

    return NextResponse.json({
      activated: true,
      plan: updated.plan,
      status: updated.status,
      provider: updated.provider,
      currentPeriodEnd: updated.currentPeriodEnd?.toISOString() ?? null,
      invoiceUrl: invoiceObj?.hosted_invoice_url ?? null,
      invoicePdf: invoiceObj?.invoice_pdf ?? null,
    });
  } catch (err) {
    return apiError(
      422,
      "PAYMENT_GATEWAY_ERROR",
      err instanceof Error ? err.message : "Could not confirm Stripe checkout"
    );
  }
}
