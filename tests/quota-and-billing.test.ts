import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, describe, expect, it } from "vitest";
import { POST as stripeWebhookPost } from "@/app/api/v1/billing/webhooks/stripe/route";
import {
  activateProSubscription,
  activateSubscriptionPlan,
  inferPaidPlanFromPayment,
  recordWebhookEventOnce,
  verifyStripeWebhookSignature,
} from "@/lib/billing/providers";
import {
  getBillingAndQuotaSummary,
  refundDailyQuota,
  requirePaidFeature,
  reserveDailyQuota,
} from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

describe("Stripe Billing Verification & Plan Quotas", () => {
  const testEmails: string[] = [];
  const testWebhookIds: string[] = [];

  afterAll(async () => {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
    if (testWebhookIds.length > 0) {
      await prisma.paymentWebhookEvent.deleteMany({
        where: { eventId: { in: testWebhookIds } },
      });
    }
  });

  it("enforces 3 images + 1 video/day free quota atomically, refunds failures, deduplicates webhooks, and unlocks unlimited on Pro", async () => {
    const email = `quota-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    testEmails.push(email);

    const user = await prisma.user.create({
      data: {
        email,
        name: "Quota Tester",
        subscription: { create: { plan: "FREE", status: "INACTIVE" } },
      },
    });

    const img1 = await reserveDailyQuota(user.id, "IMAGE", 1);
    const img2 = await reserveDailyQuota(user.id, "IMAGE", 1);
    const img3 = await reserveDailyQuota(user.id, "IMAGE", 1);
    const img4 = await reserveDailyQuota(user.id, "IMAGE", 1);
    expect(img1.allowed).toBe(true);
    expect(img2.allowed).toBe(true);
    expect(img3.allowed).toBe(true);
    expect(img4.allowed).toBe(false);

    const vid1 = await reserveDailyQuota(user.id, "VIDEO", 1);
    const vid2 = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vid1.allowed).toBe(true);
    expect(vid2.allowed).toBe(false);

    if (vid1.allowed) {
      await refundDailyQuota(user.id, "VIDEO", vid1.dateKey, 1);
    }
    const vidAfterRefund = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vidAfterRefund.allowed).toBe(true);

    const dedupeKey = `evt_once_${Date.now()}`;
    testWebhookIds.push(dedupeKey);
    expect(await recordWebhookEventOnce("stripe", dedupeKey, "checkout.session.completed")).toBe(true);
    expect(await recordWebhookEventOnce("stripe", dedupeKey, "checkout.session.completed")).toBe(false);

    await activateProSubscription({
      userId: user.id,
      provider: "stripe",
      orderId: "cs_test_pro_1",
      paymentId: "pi_test_pro_1",
    });

    const summary = await getBillingAndQuotaSummary(user.id);
    expect(summary.isPro).toBe(true);
    expect(summary.plan).toBe("PRO");
    expect(summary.provider).toBe("stripe");

    const imgPro = await reserveDailyQuota(user.id, "IMAGE", 1);
    const vidPro = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(imgPro.allowed).toBe(true);
    expect(vidPro.allowed).toBe(true);
    if (imgPro.allowed) expect(imgPro.isPro).toBe(true);
    if (vidPro.allowed) expect(vidPro.isPro).toBe(true);
  });

  it("enforces Free lock on Watermark/Enhance, activates Starter $0.96 (20 IMG + 10 VID/mo) and infers plans", async () => {
    const email = `starter-test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    testEmails.push(email);
    const user = await prisma.user.create({
      data: { email, name: "Starter Plan Tester" },
    });

    const freeGate = await requirePaidFeature(user.id, "Visible Gemini Watermark Remover");
    expect(freeGate.allowed).toBe(false);

    expect(inferPaidPlanFromPayment({ amountCents: 96 })).toBe("STARTER");
    expect(inferPaidPlanFromPayment({ amountCents: 269 })).toBe("PRO");

    await activateSubscriptionPlan({
      userId: user.id,
      plan: "STARTER",
      provider: "stripe",
      orderId: "cs_starter_01",
      paymentId: "pi_starter_01",
    });

    const starterSummary = await getBillingAndQuotaSummary(user.id);
    expect(starterSummary.plan).toBe("STARTER");
    expect(starterSummary.isPaid).toBe(true);
    expect(starterSummary.isPro).toBe(false);
    expect(starterSummary.capabilities.aiEnhance).toBe(true);
    expect(starterSummary.capabilities.watermarkRemover).toBe(true);
    expect(starterSummary.quota.periodType).toBe("MONTHLY");
    expect(starterSummary.quota.imageLimit).toBe(20);
    expect(starterSummary.quota.videoLimit).toBe(10);

    const paidGate = await requirePaidFeature(user.id, "Visible Gemini Watermark Remover");
    expect(paidGate.allowed).toBe(true);

    const imgBatch = await reserveDailyQuota(user.id, "IMAGE", 20);
    expect(imgBatch.allowed).toBe(true);
    const img21 = await reserveDailyQuota(user.id, "IMAGE", 1);
    expect(img21.allowed).toBe(false);

    const vidBatch = await reserveDailyQuota(user.id, "VIDEO", 10);
    expect(vidBatch.allowed).toBe(true);
    const vid11 = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vid11.allowed).toBe(false);

    if (vidBatch.allowed) {
      await refundDailyQuota(user.id, "VIDEO", vidBatch.dateKey, 1);
    }
    const vidRefunded = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vidRefunded.allowed).toBe(true);
  });

  it("verifies Stripe webhook HMAC signatures", () => {
    const stripeSecret = "whsec_stripe_test_123";
    const stripeBody = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const ts = Math.floor(Date.now() / 1000);
    const v1 = crypto
      .createHmac("sha256", stripeSecret)
      .update(`${ts}.${stripeBody}`, "utf8")
      .digest("hex");

    expect(
      verifyStripeWebhookSignature({
        rawBody: stripeBody,
        signatureHeader: `t=${ts},v1=${v1}`,
        secret: stripeSecret,
        nowSeconds: ts + 5,
      }).valid
    ).toBe(true);
    expect(
      verifyStripeWebhookSignature({
        rawBody: stripeBody + "tamper",
        signatureHeader: `t=${ts},v1=${v1}`,
        secret: stripeSecret,
        nowSeconds: ts + 5,
      }).valid
    ).toBe(false);
  });

  it("auto-confirms Stripe checkout via webhook, ignores unpaid checkout, and revokes full refunds", async () => {
    const email = `stripe-wh-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    testEmails.push(email);
    const cusId = `cus_test_${Date.now()}`;
    const user = await prisma.user.create({
      data: {
        email,
        name: "Stripe Auto Tester",
        subscription: {
          create: {
            plan: "FREE",
            status: "INACTIVE",
            provider: "stripe",
            providerCustomerId: cusId,
            providerOrderId: "cs_test_unpaid_1",
            pendingPlan: "STARTER",
          },
        },
      },
    });

    const prevWh = process.env.STRIPE_WEBHOOK_SECRET;
    const prevKey = process.env.STRIPE_SECRET_KEY;
    const whSecret = "whsec_unit_test_stripe_auto_1234";
    process.env.STRIPE_WEBHOOK_SECRET = whSecret;
    process.env.STRIPE_SECRET_KEY = "";

    const postSigned = async (eventObj: Record<string, unknown>) => {
      testWebhookIds.push(String(eventObj.id));
      const raw = JSON.stringify(eventObj);
      const ts = Math.floor(Date.now() / 1000);
      const v1 = crypto
        .createHmac("sha256", whSecret)
        .update(`${ts}.${raw}`, "utf8")
        .digest("hex");
      const req = new NextRequest("http://localhost:3000/api/v1/billing/webhooks/stripe", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "stripe-signature": `t=${ts},v1=${v1}`,
        },
        body: raw,
      });
      return stripeWebhookPost(req);
    };

    try {
      const unpaidRes = await postSigned({
        id: `evt_unpaid_${Date.now()}`,
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test_unpaid_1",
            customer: cusId,
            payment_status: "unpaid",
            client_reference_id: user.id,
            metadata: { userId: user.id, plan: "STARTER" },
          },
        },
      });
      expect(unpaidRes.status).toBe(200);
      let sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("FREE");
      expect(sub?.status).toBe("INACTIVE");

      const paidStarterRes = await postSigned({
        id: `evt_async_${Date.now()}`,
        type: "checkout.session.async_payment_succeeded",
        data: {
          object: {
            id: "cs_test_unpaid_1",
            customer: cusId,
            payment_status: "paid",
            payment_intent: "pi_test_async_1",
            amount_total: 96,
            metadata: { userId: user.id, plan: "STARTER" },
          },
        },
      });
      expect(paidStarterRes.status).toBe(200);
      sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("STARTER");
      expect(sub?.status).toBe("ACTIVE");

      const paidProRes = await postSigned({
        id: `evt_pro_${Date.now()}`,
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test_pro_direct_1",
            customer: cusId,
            payment_status: "paid",
            payment_intent: "pi_test_pro_direct_1",
            amount_total: 269,
            metadata: { userId: user.id, plan: "PRO" },
          },
        },
      });
      expect(paidProRes.status).toBe(200);
      sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("PRO");
      expect(sub?.providerPaymentId).toBe("pi_test_pro_direct_1");

      const refRes = await postSigned({
        id: `evt_ref_${Date.now()}`,
        type: "charge.refunded",
        data: {
          object: {
            id: "ch_test_ref_1",
            customer: cusId,
            payment_intent: "pi_test_pro_direct_1",
            refunded: true,
            amount: 269,
            amount_refunded: 269,
          },
        },
      });
      expect(refRes.status).toBe(200);
      sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("FREE");
      expect(sub?.status).toBe("CANCELED");
    } finally {
      process.env.STRIPE_WEBHOOK_SECRET = prevWh;
      process.env.STRIPE_SECRET_KEY = prevKey;
    }
  });
});
