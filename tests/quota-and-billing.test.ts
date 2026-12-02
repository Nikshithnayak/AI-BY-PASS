import crypto from "node:crypto";
import http from "node:http";
import { NextRequest } from "next/server";
import { afterAll, describe, expect, it } from "vitest";
import { POST as stripeWebhookPost } from "@/app/api/v1/billing/webhooks/stripe/route";
import {
  activateProSubscription,
  activateSubscriptionPlan,
  createYoupiCheckoutSession,
  fetchYoupiPaymentStatus,
  inferPaidPlanFromPayment,
  isYoupiPaidOutcome,
  recordWebhookEventOnce,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  verifyStripeWebhookSignature,
  verifyYoupiWebhookSignature,
} from "@/lib/billing/providers";
import {
  getBillingAndQuotaSummary,
  refundDailyQuota,
  requirePaidFeature,
  reserveDailyQuota,
} from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

describe("YouPI-PG verification + Daily Free Quotas", () => {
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

  it("verifies YouPI-PG HMAC-SHA256 webhook signatures, V2 timestamps, and replay bounds", () => {
    const secret = "youpi_whsec_test_123456";
    const now = 1_750_000_000_000;
    const deliveryId = "del_youpi_1001";
    const body = JSON.stringify({
      event: "RECONCILED",
      settlementState: "RECONCILED",
      deliveryId,
      timestamp: now,
      paymentId: "pay_youpi_1",
      orderId: "ACR_123",
      amount: "85.00",
      amountPaise: 8500,
      currency: "INR",
      method: "UPI",
      utr: "423910283746",
    });

    const sigV1 = `sha256=${crypto
      .createHmac("sha256", secret)
      .update(body, "utf8")
      .digest("hex")}`;
    const sigV2 = `sha256=${crypto
      .createHmac("sha256", secret)
      .update(`${now}.${body}`, "utf8")
      .digest("hex")}`;

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body,
        signatureHeader: sigV1,
        signatureV2Header: sigV2,
        timestampHeader: String(now),
        deliveryIdHeader: deliveryId,
        secret,
        nowMs: now + 10_000,
      }).valid
    ).toBe(true);

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body + " ",
        signatureHeader: sigV1,
        secret,
        nowMs: now + 10_000,
      }).valid
    ).toBe(false);

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body,
        signatureHeader: sigV1,
        secret: "wrong_secret",
        nowMs: now + 10_000,
      }).valid
    ).toBe(false);

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body,
        signatureHeader: "badformat",
        secret,
        nowMs: now + 10_000,
      }).valid
    ).toBe(false);

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body,
        signatureHeader: sigV1,
        timestampHeader: String(now),
        secret,
        toleranceMs: 60_000,
        nowMs: now + 120_000,
      }).valid
    ).toBe(false);

    expect(
      verifyYoupiWebhookSignature({
        rawBody: body,
        signatureHeader: sigV1,
        deliveryIdHeader: "wrong_delivery_id",
        secret,
        nowMs: now + 10_000,
      }).valid
    ).toBe(false);
  });

  it("unlocks only on settled YouPI-PG outcomes unless observed success is opted in", () => {
    expect(
      isYoupiPaidOutcome({
        eventOrStatus: "RECONCILED",
        settlementState: "RECONCILED",
      })
    ).toBe(true);
    expect(isYoupiPaidOutcome({ eventOrStatus: "SUCCESS" })).toBe(true);
    expect(
      isYoupiPaidOutcome({
        eventOrStatus: "OBSERVED_SUCCESS",
        settlementState: "NOT_RECONCILED",
        acceptObservedSuccess: false,
      })
    ).toBe(false);
    expect(
      isYoupiPaidOutcome({
        eventOrStatus: "OBSERVED_SUCCESS",
        settlementState: "NOT_RECONCILED",
        acceptObservedSuccess: true,
      })
    ).toBe(true);
    expect(isYoupiPaidOutcome({ eventOrStatus: "MANUAL_REVIEW" })).toBe(false);
    expect(isYoupiPaidOutcome({ eventOrStatus: "FAILED" })).toBe(false);
    expect(isYoupiPaidOutcome({ eventOrStatus: "EXPIRED" })).toBe(false);
  });

  it("enforces 2 images + 1 video/day free quota atomically, refunds failures, deduplicates webhooks, and unlocks unlimited on Pro", async () => {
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
    expect(img1.allowed).toBe(true);
    expect(img2.allowed).toBe(true);
    expect(img3.allowed).toBe(false);

    const vid1 = await reserveDailyQuota(user.id, "VIDEO", 1);
    const vid2 = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vid1.allowed).toBe(true);
    expect(vid2.allowed).toBe(false);

    if (vid1.allowed) {
      await refundDailyQuota(user.id, "VIDEO", vid1.dateKey, 1);
    }
    const vidAfterRefund = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(vidAfterRefund.allowed).toBe(true);

    const dedupeKey = `del_once_${Date.now()}`;
    testWebhookIds.push(dedupeKey);
    expect(await recordWebhookEventOnce("youpi-pg", dedupeKey, "RECONCILED")).toBe(true);
    expect(await recordWebhookEventOnce("youpi-pg", dedupeKey, "RECONCILED")).toBe(false);

    // Pro $1/mo activation via YouPI-PG unlocks unlimited daily processing
    await activateProSubscription({
      userId: user.id,
      provider: "youpi-pg",
      orderId: "ACR_TEST_1",
      paymentId: "pay_youpi_test_1",
    });

    const summary = await getBillingAndQuotaSummary(user.id);
    expect(summary.isPro).toBe(true);
    expect(summary.plan).toBe("PRO");
    expect(summary.provider).toBe("youpi-pg");

    const imgPro = await reserveDailyQuota(user.id, "IMAGE", 1);
    const vidPro = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(imgPro.allowed).toBe(true);
    expect(vidPro.allowed).toBe(true);
    if (imgPro.allowed) expect(imgPro.isPro).toBe(true);
    if (vidPro.allowed) expect(vidPro.isPro).toBe(true);
  });

  it("creates and queries YouPI-PG payment sessions over HTTP and persists pending order metadata", async () => {
    const email = `youpi-http-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    testEmails.push(email);
    const user = await prisma.user.create({
      data: { email, name: "YouPI Checkout Tester" },
    });

    let capturedHeaders: http.IncomingHttpHeaders = {};
    let capturedBody: Record<string, unknown> = {};
    const server = http.createServer(async (req, res) => {
      if (req.method === "POST" && req.url === "/api/v1/payments") {
        capturedHeaders = req.headers;
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        capturedBody = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        res.writeHead(201, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            paymentId: "pay_youpi_live_01",
            orderId: capturedBody.orderId,
            amount: "85.00",
            amountPaise: "8500",
            currency: "INR",
            status: "INITIATED",
            checkoutUrl: "http://127.0.0.1:7000/checkout/pay_youpi_live_01",
          })
        );
        return;
      }
      if (req.method === "GET" && req.url === "/api/v1/payments/pay_youpi_live_01") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            paymentId: "pay_youpi_live_01",
            orderId: capturedBody.orderId,
            amount: "85.00",
            amountPaise: "8500",
            currency: "INR",
            status: "RECONCILED",
            settlementState: "RECONCILED",
            method: "UPI",
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address() as { port: number };

    const prevApi = process.env.YOUPI_API_URL;
    const prevCheckout = process.env.YOUPI_CHECKOUT_URL;
    const prevMerchantId = process.env.YOUPI_MERCHANT_ID;
    const prevMerchantKey = process.env.YOUPI_MERCHANT_KEY;

    process.env.YOUPI_API_URL = `http://127.0.0.1:${addr.port}`;
    process.env.YOUPI_CHECKOUT_URL = "";
    process.env.YOUPI_MERCHANT_ID = "00000000-0000-0000-0000-000000000001";
    process.env.YOUPI_MERCHANT_KEY = "mk_test_youpi_key_1234";

    try {
      const session = await createYoupiCheckoutSession(
        { id: user.id, email: user.email, name: user.name },
        "MANUAL_UPI"
      );
      expect(session.provider).toBe("youpi-pg");
      expect(session.paymentId).toBe("pay_youpi_live_01");
      expect(session.checkoutUrl).toContain("/checkout/pay_youpi_live_01");
      expect(capturedHeaders["x-merchant-id"]).toBe("00000000-0000-0000-0000-000000000001");
      expect(capturedHeaders["x-merchant-key"]).toBe("mk_test_youpi_key_1234");
      expect(capturedBody.method).toBe("MANUAL_UPI");

      const sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.provider).toBe("youpi-pg");
      expect(sub?.providerPaymentId).toBe("pay_youpi_live_01");
      expect(sub?.plan).toBe("FREE");

      const status = await fetchYoupiPaymentStatus("pay_youpi_live_01");
      expect(status.status).toBe("RECONCILED");
      expect(
        isYoupiPaidOutcome({
          eventOrStatus: status.status,
          settlementState: status.settlementState,
        })
      ).toBe(true);
    } finally {
      process.env.YOUPI_API_URL = prevApi;
      process.env.YOUPI_CHECKOUT_URL = prevCheckout;
      process.env.YOUPI_MERCHANT_ID = prevMerchantId;
      process.env.YOUPI_MERCHANT_KEY = prevMerchantKey;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("enforces Free lock on Watermark/Enhance, activates Starter ₹89 (20 IMG + 10 VID/mo) and infers plans", async () => {
    const email = `starter-test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    testEmails.push(email);
    const user = await prisma.user.create({
      data: { email, name: "Starter Plan Tester" },
    });

    const freeGate = await requirePaidFeature(user.id, "Visible Gemini Watermark Remover");
    expect(freeGate.allowed).toBe(false);

    expect(inferPaidPlanFromPayment({ amount: "89.00" })).toBe("STARTER");
    expect(inferPaidPlanFromPayment({ amount: "249.00" })).toBe("PRO");

    await activateSubscriptionPlan({
      userId: user.id,
      plan: "STARTER",
      provider: "youpi-pg",
      orderId: "ACR_STARTER_01",
      paymentId: "pay_starter_01",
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

  it("verifies Stripe and Razorpay webhook and checkout HMAC signatures", () => {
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

    const rzpSecret = "rzp_secret_test_abc";
    const orderId = "order_Test123";
    const payId = "pay_Test999";
    const rzpSig = crypto
      .createHmac("sha256", rzpSecret)
      .update(`${orderId}|${payId}`, "utf8")
      .digest("hex");

    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId: payId,
        signature: rzpSig,
        secret: rzpSecret,
      })
    ).toBe(true);
    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId: payId,
        signature: "0".repeat(64),
        secret: rzpSecret,
      })
    ).toBe(false);

    const rzpBody = JSON.stringify({ event: "payment.captured" });
    const rzpWhSig = crypto
      .createHmac("sha256", rzpSecret)
      .update(rzpBody, "utf8")
      .digest("hex");
    expect(
      verifyRazorpayWebhookSignature({
        rawBody: rzpBody,
        signatureHeader: rzpWhSig,
        secret: rzpSecret,
      })
    ).toBe(true);
  });

  it("auto-confirms Stripe checkout & invoices via webhook, ignores unpaid checkout, and revokes full refunds", async () => {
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
      // 1. checkout.session.completed with payment_status="unpaid" MUST NOT activate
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

      // 2. checkout.session.async_payment_succeeded MUST activate automatically
      const asyncRes = await postSigned({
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
      expect(asyncRes.status).toBe(200);
      sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("STARTER");
      expect(sub?.status).toBe("ACTIVE");

      // 3. invoice.paid MUST activate PRO automatically via customer lookup
      const invRes = await postSigned({
        id: `evt_inv_${Date.now()}`,
        type: "invoice.paid",
        data: {
          object: {
            id: "in_test_pro_1",
            number: "INV-0001",
            customer: cusId,
            amount_paid: 269,
            total: 269,
            metadata: { plan: "PRO" },
            payments: {
              data: [{ payment: { payment_intent: "pi_test_inv_pro_1" } }],
            },
          },
        },
      });
      expect(invRes.status).toBe(200);
      sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
      expect(sub?.plan).toBe("PRO");
      expect(sub?.providerPaymentId).toBe("pi_test_inv_pro_1");

      // 4. full charge.refunded revokes back to FREE
      const refRes = await postSigned({
        id: `evt_ref_${Date.now()}`,
        type: "charge.refunded",
        data: {
          object: {
            id: "ch_test_ref_1",
            customer: cusId,
            payment_intent: "pi_test_inv_pro_1",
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

  it("disables YouPI-PG cleanly when YOUPI_ENABLED is false even if keys are present", async () => {
    const { env } = await import("@/lib/env");
    const prevEnabled = process.env.YOUPI_ENABLED;
    const prevApi = process.env.YOUPI_API_URL;
    const prevMerchant = process.env.YOUPI_MERCHANT_ID;
    const prevKey = process.env.YOUPI_MERCHANT_KEY;
    try {
      process.env.YOUPI_API_URL = "https://pay-api.aicontentremover.in";
      process.env.YOUPI_MERCHANT_ID = "00000000-0000-0000-0000-000000000001";
      process.env.YOUPI_MERCHANT_KEY = "test_key";
      process.env.YOUPI_ENABLED = "true";
      expect(env.youpiEnabled).toBe(true);
      process.env.YOUPI_ENABLED = "false";
      expect(env.youpiEnabled).toBe(false);
    } finally {
      process.env.YOUPI_ENABLED = prevEnabled;
      process.env.YOUPI_API_URL = prevApi;
      process.env.YOUPI_MERCHANT_ID = prevMerchant;
      process.env.YOUPI_MERCHANT_KEY = prevKey;
    }
  });
});
