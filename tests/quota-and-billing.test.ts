import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  activateProSubscription,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  verifyStripeWebhookSignature,
} from "@/lib/billing/providers";
import {
  getBillingAndQuotaSummary,
  refundDailyQuota,
  reserveDailyQuota,
} from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

describe("Stripe & Razorpay verification + Daily Free Quotas", () => {
  const testEmails: string[] = [];

  afterAll(async () => {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
  });

  it("verifies Stripe webhook HMAC-SHA256 signatures and enforces replay window", () => {
    const secret = "whsec_test_secret_123456";
    const body = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const now = 1_750_000_000;
    const v1 = crypto
      .createHmac("sha256", secret)
      .update(`${now}.${body}`)
      .digest("hex");

    expect(
      verifyStripeWebhookSignature(body, `t=${now},v1=${v1}`, secret, now + 10)
    ).toBe(true);
    expect(
      verifyStripeWebhookSignature(body + "x", `t=${now},v1=${v1}`, secret, now + 10)
    ).toBe(false);
    expect(
      verifyStripeWebhookSignature(body, `t=${now},v1=${v1}`, "wrong", now + 10)
    ).toBe(false);
    expect(
      verifyStripeWebhookSignature(body, `t=${now},v1=${v1}`, secret, now + 600)
    ).toBe(false);
  });

  it("verifies Razorpay order/subscription payment & webhook signatures", () => {
    const keySecret = "rzp_secret_123456";
    const orderId = "order_ABC123";
    const paymentId = "pay_XYZ789";
    const orderSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId,
        signature: orderSig,
        secret: keySecret,
      })
    ).toBe(true);
    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId: "pay_WRONG",
        signature: orderSig,
        secret: keySecret,
      })
    ).toBe(false);

    const subId = "sub_DEF456";
    const subSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${paymentId}|${subId}`)
      .digest("hex");
    expect(
      verifyRazorpayPaymentSignature({
        subscriptionId: subId,
        paymentId,
        signature: subSig,
        secret: keySecret,
      })
    ).toBe(true);

    const whSecret = "rzp_wh_secret";
    const whBody = JSON.stringify({ event: "payment.captured" });
    const whSig = crypto.createHmac("sha256", whSecret).update(whBody).digest("hex");
    expect(verifyRazorpayWebhookSignature(whBody, whSig, whSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(whBody, "deadbeef", whSecret)).toBe(false);
  });

  it("enforces 2 images + 1 video/day free quota atomically, refunds failures, and unlocks unlimited on Pro", async () => {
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

    // Pro $1/mo activation unlocks unlimited daily processing
    await activateProSubscription({
      userId: user.id,
      provider: "stripe",
      customerId: "cus_test_1",
      subscriptionId: "sub_test_1",
    });

    const summary = await getBillingAndQuotaSummary(user.id);
    expect(summary.isPro).toBe(true);
    expect(summary.plan).toBe("PRO");

    const imgPro = await reserveDailyQuota(user.id, "IMAGE", 1);
    const vidPro = await reserveDailyQuota(user.id, "VIDEO", 1);
    expect(imgPro.allowed).toBe(true);
    expect(vidPro.allowed).toBe(true);
    if (imgPro.allowed) expect(imgPro.isPro).toBe(true);
    if (vidPro.allowed) expect(vidPro.isPro).toBe(true);
  });
});
