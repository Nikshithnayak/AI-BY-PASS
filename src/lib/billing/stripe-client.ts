import Stripe from "stripe";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Instantiates a fresh Stripe SDK client from environment configuration.
 * Avoids deprecated module-level global API key assignment.
 */
export function getStripeClient(): Stripe {
  const secretKey = env.stripeSecretKey;
  if (!secretKey) {
    throw new Error("Stripe secret key is not configured.");
  }
  return new Stripe(secretKey, {
    typescript: true,
    maxNetworkRetries: 2,
    appInfo: {
      name: "AI Content Remover",
      url: "https://www.aicontentremover.in",
    },
  });
}

/**
 * Finds or creates a persistent Stripe Customer for a user and links it
 * to their Subscription record so Checkout Sessions and Invoices stay unified.
 */
export async function ensureStripeCustomer(
  stripe: Stripe,
  user: { id: string; email: string; name: string }
): Promise<string> {
  const existingSub = await prisma.subscription.findUnique({
    where: { userId: user.id },
    select: { providerCustomerId: true },
  });

  const storedCustomerId = existingSub?.providerCustomerId?.trim() || "";
  if (storedCustomerId.startsWith("cus_")) {
    try {
      const retrieved = await stripe.customers.retrieve(storedCustomerId);
      if (!("deleted" in retrieved && retrieved.deleted)) {
        return retrieved.id;
      }
    } catch {
      // Fall through to lookup/create if cached ID came from a different environment
    }
  }

  const list = await stripe.customers.list({
    email: user.email,
    limit: 1,
  });
  let customerId = list.data[0]?.id || "";

  if (!customerId) {
    const created = await stripe.customers.create(
      {
        email: user.email,
        name: user.name || user.email.split("@")[0],
        metadata: { userId: user.id },
      },
      { idempotencyKey: `acr_customer_${user.id}` }
    );
    customerId = created.id;
  }

  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: { providerCustomerId: customerId },
    create: {
      userId: user.id,
      plan: "FREE",
      status: "INACTIVE",
      provider: "stripe",
      providerCustomerId: customerId,
      amountUsdCents: env.stripeProAmountCents,
    },
  });

  return customerId;
}
