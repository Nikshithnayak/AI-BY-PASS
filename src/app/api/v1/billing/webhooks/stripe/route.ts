import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { apiError } from "@/lib/auth/api-guard";
import {
  activateSubscriptionPlan,
  fetchStripeInvoiceById,
  inferPaidPlanFromPayment,
  type PaidPlanChoice,
  recordStripeBillingAudit,
  recordWebhookEventOnce,
  verifyStripeWebhookSignature,
} from "@/lib/billing/providers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

function extractId(
  value: string | { id?: string | null } | null | undefined
): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return typeof value.id === "string" ? value.id : null;
}

async function resolveUserFromStripeGraph(input: {
  customerId?: string | null;
  subscriptionId?: string | null;
  paymentIntentId?: string | null;
  orderId?: string | null;
  metaUserId?: string | null;
}) {
  if (input.customerId) {
    const byCust = await prisma.subscription.findFirst({
      where: { providerCustomerId: input.customerId },
    });
    if (byCust) return byCust;
  }
  if (input.subscriptionId) {
    const bySub = await prisma.subscription.findFirst({
      where: { providerSubscriptionId: input.subscriptionId },
    });
    if (bySub) return bySub;
  }
  if (input.paymentIntentId) {
    const byPi = await prisma.subscription.findFirst({
      where: { providerPaymentId: input.paymentIntentId },
    });
    if (byPi) return byPi;
  }
  if (input.orderId) {
    const byOrder = await prisma.subscription.findFirst({
      where: { providerOrderId: input.orderId },
    });
    if (byOrder) return byOrder;
  }
  if (input.metaUserId) {
    const byUser = await prisma.subscription.findUnique({
      where: { userId: input.metaUserId },
    });
    if (byUser) return byUser;
  }
  return null;
}

function resolvePlanFromStripeEvent(input: {
  metaPlan?: string | null;
  pendingPlan?: string | null;
  amountCents?: number | null;
}): PaidPlanChoice {
  const meta = (input.metaPlan || "").trim().toUpperCase();
  if (meta === "STARTER" || meta === "STARTER_MONTHLY") return "STARTER";
  if (meta === "PRO" || meta === "PRO_MONTHLY") return "PRO";
  if (
    typeof input.amountCents === "number" &&
    input.amountCents > 0 &&
    Math.abs(input.amountCents - env.stripeStarterAmountCents) <
      Math.abs(input.amountCents - env.stripeProAmountCents)
  ) {
    return "STARTER";
  }
  return inferPaidPlanFromPayment({
    metaPlan: input.metaPlan,
    pendingPlan: input.pendingPlan,
  });
}

export async function POST(req: NextRequest) {
  if (!env.stripeWebhookSecret) {
    return apiError(503, "WEBHOOK_NOT_CONFIGURED", "STRIPE_WEBHOOK_SECRET is not set.");
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get("stripe-signature") || "";

  const verified = verifyStripeWebhookSignature({
    rawBody,
    signatureHeader: sigHeader,
    secret: env.stripeWebhookSecret,
  });
  if (!verified.valid) {
    return apiError(401, "INVALID_SIGNATURE", verified.reason || "Invalid Stripe signature");
  }

  let event: Stripe.Event;
  try {
    event = JSON.parse(rawBody) as Stripe.Event;
  } catch {
    return apiError(400, "INVALID_PAYLOAD", "Malformed Stripe webhook JSON");
  }

  if (!event.id || !event.type) {
    return apiError(400, "INVALID_PAYLOAD", "Malformed Stripe webhook event");
  }

  const firstTime = await recordWebhookEventOnce("stripe", event.id, event.type);
  if (!firstTime) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      // Do not fulfill unpaid sessions (e.g., delayed-notification payment methods before settlement)
      if (session.payment_status === "unpaid") {
        break;
      }

      const customerId = extractId(session.customer);
      const paymentIntentId = extractId(session.payment_intent);
      const invoiceId = extractId(session.invoice);
      const sub = await resolveUserFromStripeGraph({
        customerId,
        orderId: session.id,
        metaUserId: session.metadata?.userId || session.client_reference_id || null,
      });
      const userId =
        sub?.userId || session.metadata?.userId || session.client_reference_id || null;

      if (userId) {
        const plan = resolvePlanFromStripeEvent({
          metaPlan: session.metadata?.plan,
          pendingPlan: sub?.pendingPlan,
          amountCents: session.amount_total,
        });

        await activateSubscriptionPlan({
          userId,
          plan,
          provider: "stripe",
          customerId,
          orderId: session.id,
          paymentId: paymentIntentId ?? session.id,
        });

        let hostedInvoiceUrl: string | null = null;
        let invoicePdf: string | null = null;
        if (invoiceId && env.stripeEnabled) {
          const inv = await fetchStripeInvoiceById(invoiceId).catch(() => null);
          hostedInvoiceUrl = inv?.hosted_invoice_url ?? null;
          invoicePdf = inv?.invoice_pdf ?? null;
        }

        await recordStripeBillingAudit({
          userId,
          action: "STRIPE_PAYMENT_CONFIRMED",
          targetType: "checkout_session",
          targetId: session.id,
          detail: {
            eventType: event.type,
            plan,
            amountUsd:
              typeof session.amount_total === "number"
                ? (session.amount_total / 100).toFixed(2)
                : null,
            paymentIntentId,
            invoiceId,
            hostedInvoiceUrl,
            invoicePdf,
          },
        });
      }
      break;
    }

    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      const sub = await resolveUserFromStripeGraph({
        customerId: extractId(session.customer),
        orderId: session.id,
        metaUserId: session.metadata?.userId || session.client_reference_id || null,
      });
      if (sub) {
        if (sub.providerOrderId === session.id) {
          await prisma.subscription
            .update({
              where: { id: sub.id },
              data: { pendingPlan: null },
            })
            .catch(() => {});
        }
        await recordStripeBillingAudit({
          userId: sub.userId,
          action: "STRIPE_PAYMENT_FAILED",
          targetType: "checkout_session",
          targetId: session.id,
          detail: { eventType: event.type, status: session.payment_status },
        });
      }
      break;
    }

    case "invoice.finalized": {
      const inv = event.data.object as Stripe.Invoice;
      const customerId = extractId(inv.customer);
      const sub = await resolveUserFromStripeGraph({
        customerId,
        subscriptionId: extractId(inv.parent?.subscription_details?.subscription),
        metaUserId:
          inv.metadata?.userId ||
          inv.parent?.subscription_details?.metadata?.userId ||
          null,
      });
      const userId = sub?.userId || inv.metadata?.userId || null;
      if (userId) {
        await recordStripeBillingAudit({
          userId,
          action: "STRIPE_INVOICE_FINALIZED",
          targetType: "invoice",
          targetId: inv.id,
          detail: {
            invoiceId: inv.id,
            number: inv.number ?? null,
            status: inv.status ?? "open",
            hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
            invoicePdf: inv.invoice_pdf ?? null,
          },
        });
      }
      break;
    }

    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      const customerId = extractId(inv.customer);
      const subscriptionId = extractId(inv.parent?.subscription_details?.subscription);
      const sub = await resolveUserFromStripeGraph({
        customerId,
        subscriptionId,
        metaUserId:
          inv.metadata?.userId ||
          inv.parent?.subscription_details?.metadata?.userId ||
          null,
      });
      const userId =
        sub?.userId ||
        inv.metadata?.userId ||
        inv.parent?.subscription_details?.metadata?.userId ||
        null;

      if (userId) {
        const plan = resolvePlanFromStripeEvent({
          metaPlan:
            inv.metadata?.plan || inv.parent?.subscription_details?.metadata?.plan,
          pendingPlan: sub?.pendingPlan,
          amountCents: inv.amount_paid || inv.total,
        });

        const firstPayment = inv.payments?.data?.[0]?.payment;
        const paymentId =
          extractId(firstPayment?.payment_intent) ||
          extractId(firstPayment?.charge) ||
          inv.id;

        await activateSubscriptionPlan({
          userId,
          plan,
          provider: "stripe",
          customerId,
          subscriptionId,
          orderId: inv.id,
          paymentId,
        });

        await recordStripeBillingAudit({
          userId,
          action: "STRIPE_INVOICE_PAID",
          targetType: "invoice",
          targetId: inv.id,
          detail: {
            invoiceId: inv.id,
            number: inv.number ?? null,
            plan,
            amountPaidUsd: ((inv.amount_paid || inv.total || 0) / 100).toFixed(2),
            hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
            invoicePdf: inv.invoice_pdf ?? null,
          },
        });
      }
      break;
    }

    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const sub = await resolveUserFromStripeGraph({
        customerId: extractId(inv.customer),
        subscriptionId: extractId(inv.parent?.subscription_details?.subscription),
        metaUserId: inv.metadata?.userId || null,
      });
      if (sub) {
        await prisma.subscription
          .update({
            where: { id: sub.id },
            data: { status: "PAST_DUE" },
          })
          .catch(() => {});
        await recordStripeBillingAudit({
          userId: sub.userId,
          action: "STRIPE_INVOICE_FAILED",
          targetType: "invoice",
          targetId: inv.id,
          detail: {
            invoiceId: inv.id,
            number: inv.number ?? null,
            hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
          },
        });
      }
      break;
    }

    case "charge.refunded": {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId = extractId(charge.payment_intent);
      const customerId = extractId(charge.customer);
      const sub = await resolveUserFromStripeGraph({
        customerId,
        paymentIntentId,
        metaUserId: charge.metadata?.userId || null,
      });
      if (sub) {
        const fullRefund = charge.refunded || charge.amount_refunded >= charge.amount;
        if (fullRefund && sub.provider === "stripe") {
          await prisma.subscription.update({
            where: { id: sub.id },
            data: { plan: "FREE", status: "CANCELED", pendingPlan: null },
          });
        }
        await recordStripeBillingAudit({
          userId: sub.userId,
          action: "STRIPE_CHARGE_REFUNDED",
          targetType: "charge",
          targetId: charge.id,
          detail: {
            fullRefund,
            amountRefundedCents: charge.amount_refunded,
            paymentIntentId,
          },
        });
      }
      break;
    }

    case "charge.dispute.created": {
      const dispute = event.data.object as Stripe.Dispute;
      const paymentIntentId = extractId(dispute.payment_intent);
      const sub = await resolveUserFromStripeGraph({ paymentIntentId });
      if (sub) {
        await recordStripeBillingAudit({
          userId: sub.userId,
          action: "STRIPE_DISPUTE_CREATED",
          targetType: "dispute",
          targetId: dispute.id,
          detail: {
            reason: dispute.reason,
            status: dispute.status,
            amountCents: dispute.amount,
            paymentIntentId,
          },
        });
      }
      break;
    }

    case "radar.early_fraud_warning.created": {
      const warning = event.data.object as Stripe.Radar.EarlyFraudWarning;
      const paymentIntentId = extractId(warning.payment_intent);
      const sub = await resolveUserFromStripeGraph({ paymentIntentId });
      if (sub) {
        if (sub.provider === "stripe") {
          await prisma.subscription.update({
            where: { id: sub.id },
            data: { plan: "FREE", status: "CANCELED", pendingPlan: null },
          });
        }
        await recordStripeBillingAudit({
          userId: sub.userId,
          action: "STRIPE_FRAUD_WARNING",
          targetType: "early_fraud_warning",
          targetId: warning.id,
          detail: {
            fraudType: warning.fraud_type,
            actionable: warning.actionable,
            paymentIntentId,
          },
        });
      }
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}
