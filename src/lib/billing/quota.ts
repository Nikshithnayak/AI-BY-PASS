import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export type QuotaMediaKind = "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";
export type PlanTier = "FREE" | "STARTER" | "PRO";

export interface BillingQuotaSummary {
  plan: PlanTier;
  status: string;
  provider: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  isPaid: boolean;
  isPro: boolean;
  priceUsdCents: number;
  capabilities: {
    aiEnhance: boolean;
    video4k: boolean;
    watermarkRemover: boolean;
    priorityQueue: boolean;
  };
  quota: {
    periodType: "DAILY" | "MONTHLY" | "UNLIMITED";
    dateKey: string;
    monthKey: string;
    resetsAt: string;
    imageUsed: number;
    imageLimit: number;
    videoUsed: number;
    videoLimit: number;
    documentUsed: number;
    documentLimit: number;
    audioUsed: number;
    audioLimit: number;
    imageRemaining: number | null;
    videoRemaining: number | null;
    documentRemaining: number | null;
    audioRemaining: number | null;
  };
  tiers: {
    starter: {
      plan: "STARTER";
      name: string;
      inr: string;
      usdApprox: string;
      storageMb: number;
      retentionDays: number;
      limits: { images: number; videos: number; documents: number; audio: number };
    };
    pro: {
      plan: "PRO";
      name: string;
      inr: string;
      usdApprox: string;
      storageMb: number;
      retentionDays: number;
    };
  };
  gateways: {
    youpiEnabled: boolean;
    youpiPaymentMethod: "UPI" | "MANUAL_UPI";
    youpiAmount: string;
    youpiStarterAmount: string;
    youpiProAmount: string;
    youpiCurrency: string;
    stripeEnabled: boolean;
    stripePublishableKey?: string;
    stripeStarterUsd: string;
    stripeProUsd: string;
    razorpayEnabled: boolean;
    razorpayKeyId: string;
    razorpayStarterAmount: string;
    razorpayProAmount: string;
  };
}

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcMonthKey(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export function getUtcResetIso(now = new Date()): string {
  const tomorrow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return tomorrow.toISOString();
}

export function getMonthlyResetIso(now = new Date()): string {
  const nextMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0)
  );
  return nextMonth.toISOString();
}

export function isUnlimitedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return env.adminUnlimitedEmails.has(email.trim().toLowerCase());
}

export function getActivePlanTier(
  sub: {
    plan: string;
    status: string;
    currentPeriodEnd: Date | null;
  } | null,
  now = new Date()
): PlanTier {
  if (!sub || sub.status !== "ACTIVE") return "FREE";
  if (sub.currentPeriodEnd && sub.currentPeriodEnd <= now) return "FREE";
  if (sub.plan === "PRO") return "PRO";
  if (sub.plan === "STARTER") return "STARTER";
  return "FREE";
}

export function isSubscriptionActive(
  sub: {
    plan: string;
    status: string;
    currentPeriodEnd: Date | null;
  } | null,
  now = new Date()
): boolean {
  return getActivePlanTier(sub, now) !== "FREE";
}

export async function getBillingAndQuotaSummary(
  userId: string
): Promise<BillingQuotaSummary> {
  const now = new Date();
  const dateKey = getUtcDateKey(now);
  const monthKey = getUtcMonthKey(now);

  const [user, sub, dailyUsage, monthlyUsage] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.dailyQuotaUsage.findUnique({
      where: { userId_dateKey: { userId, dateKey } },
    }),
    prisma.monthlyQuotaUsage.findUnique({
      where: { userId_monthKey: { userId, monthKey } },
    }),
  ]);

  const isAdmin = isUnlimitedAdminEmail(user?.email);
  const activeTier: PlanTier = isAdmin ? "PRO" : getActivePlanTier(sub, now);
  const isPaid = activeTier !== "FREE";
  const isPro = activeTier === "PRO";
  const isStarter = activeTier === "STARTER";

  const imageUsed = isStarter ? (monthlyUsage?.imageCount ?? 0) : (dailyUsage?.imageCount ?? 0);
  const videoUsed = isStarter ? (monthlyUsage?.videoCount ?? 0) : (dailyUsage?.videoCount ?? 0);
  const documentUsed = isStarter
    ? (monthlyUsage?.documentCount ?? 0)
    : (dailyUsage?.documentCount ?? 0);
  const audioUsed = isStarter ? (monthlyUsage?.audioCount ?? 0) : (dailyUsage?.audioCount ?? 0);

  const imageLimit = isStarter ? env.starterMonthlyImageLimit : env.freeDailyImageLimit;
  const videoLimit = isStarter ? env.starterMonthlyVideoLimit : env.freeDailyVideoLimit;
  const documentLimit = isStarter
    ? env.starterMonthlyDocumentLimit
    : env.freeDailyDocumentLimit;
  const audioLimit = isStarter ? env.starterMonthlyAudioLimit : env.freeDailyAudioLimit;

  return {
    plan: activeTier,
    status: isPaid ? "ACTIVE" : sub?.status || "INACTIVE",
    provider: isAdmin ? "admin-unlimited" : (sub?.provider ?? null),
    currentPeriodEnd: isAdmin ? null : (sub?.currentPeriodEnd?.toISOString() ?? null),
    cancelAtPeriodEnd: isAdmin ? false : Boolean(sub?.cancelAtPeriodEnd),
    isPaid,
    isPro,
    priceUsdCents: isStarter ? 96 : 269,
    capabilities: {
      aiEnhance: isPaid,
      video4k: isPaid,
      watermarkRemover: isPaid,
      priorityQueue: isPro,
    },
    quota: {
      periodType: isPro ? "UNLIMITED" : isStarter ? "MONTHLY" : "DAILY",
      dateKey,
      monthKey,
      resetsAt: isStarter ? getMonthlyResetIso(now) : getUtcResetIso(now),
      imageUsed,
      imageLimit,
      videoUsed,
      videoLimit,
      documentUsed,
      documentLimit,
      audioUsed,
      audioLimit,
      imageRemaining: isPro ? null : Math.max(0, imageLimit - imageUsed),
      videoRemaining: isPro ? null : Math.max(0, videoLimit - videoUsed),
      documentRemaining: isPro ? null : Math.max(0, documentLimit - documentUsed),
      audioRemaining: isPro ? null : Math.max(0, audioLimit - audioUsed),
    },
    tiers: {
      starter: {
        plan: "STARTER",
        name: "Starter Creator",
        inr: env.youpiStarterAmount,
        usdApprox: "0.96",
        storageMb: Math.round(env.starterWorkspaceStorageBytes / (1024 * 1024)),
        retentionDays: Math.round(env.proArchiveRetentionHours / 24),
        limits: {
          images: env.starterMonthlyImageLimit,
          videos: env.starterMonthlyVideoLimit,
          documents: env.starterMonthlyDocumentLimit,
          audio: env.starterMonthlyAudioLimit,
        },
      },
      pro: {
        plan: "PRO",
        name: "Pro Unlimited",
        inr: env.youpiProAmount,
        usdApprox: "2.69",
        storageMb: Math.round(env.proWorkspaceStorageBytes / (1024 * 1024)),
        retentionDays: Math.round(env.proArchiveRetentionHours / 24),
      },
    },
    gateways: {
      youpiEnabled: env.youpiEnabled,
      youpiPaymentMethod: env.youpiPaymentMethod,
      youpiAmount: env.youpiProAmount,
      youpiStarterAmount: env.youpiStarterAmount,
      youpiProAmount: env.youpiProAmount,
      youpiCurrency: env.youpiCurrency,
      stripeEnabled: env.stripeEnabled,
      stripePublishableKey: env.stripePublishableKey,
      stripeStarterUsd: (env.stripeStarterAmountCents / 100).toFixed(2),
      stripeProUsd: (env.stripeProAmountCents / 100).toFixed(2),
      razorpayEnabled: env.razorpayEnabled,
      razorpayKeyId: env.razorpayKeyId,
      razorpayStarterAmount: (env.razorpayStarterPaise / 100).toFixed(2),
      razorpayProAmount: (env.razorpayProPaise / 100).toFixed(2),
    },
  };
}

export type QuotaReservationResult =
  | {
      allowed: true;
      isPro: boolean;
      isPaid: boolean;
      plan: PlanTier;
      dateKey: string;
      reservedCount: number;
    }
  | {
      allowed: false;
      summary: BillingQuotaSummary;
    };

/**
 * Atomically checks Pro Unlimited / Starter monthly limits / Free daily limits
 * and reserves `count` slots for the authenticated user.
 */
export async function reserveDailyQuota(
  userId: string,
  kind: QuotaMediaKind,
  count = 1
): Promise<QuotaReservationResult> {
  const now = new Date();
  const dateKey = getUtcDateKey(now);
  const monthKey = getUtcMonthKey(now);

  const reserved = await prisma.$transaction(async (tx) => {
    const [user, sub] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { email: true } }),
      tx.subscription.findUnique({ where: { userId } }),
    ]);
    const isAdmin = isUnlimitedAdminEmail(user?.email);
    const tier: PlanTier = isAdmin ? "PRO" : getActivePlanTier(sub, now);

    if (tier === "PRO") {
      return {
        allowed: true as const,
        isPro: true,
        isPaid: true,
        plan: "PRO" as PlanTier,
        dateKey,
        reservedCount: 0,
      };
    }

    if (tier === "STARTER") {
      const starterLimit =
        kind === "IMAGE"
          ? env.starterMonthlyImageLimit
          : kind === "VIDEO"
            ? env.starterMonthlyVideoLimit
            : kind === "AUDIO"
              ? env.starterMonthlyAudioLimit
              : env.starterMonthlyDocumentLimit;

      if (count > starterLimit) {
        return { allowed: false as const };
      }

      await tx.monthlyQuotaUsage.upsert({
        where: { userId_monthKey: { userId, monthKey } },
        update: {},
        create: {
          userId,
          monthKey,
          imageCount: 0,
          videoCount: 0,
          documentCount: 0,
          audioCount: 0,
        },
      });

      const maxAllowedBefore = starterLimit - count;
      const updated =
        kind === "IMAGE"
          ? await tx.monthlyQuotaUsage.updateMany({
              where: { userId, monthKey, imageCount: { lte: maxAllowedBefore } },
              data: { imageCount: { increment: count } },
            })
          : kind === "VIDEO"
            ? await tx.monthlyQuotaUsage.updateMany({
                where: { userId, monthKey, videoCount: { lte: maxAllowedBefore } },
                data: { videoCount: { increment: count } },
              })
            : kind === "AUDIO"
              ? await tx.monthlyQuotaUsage.updateMany({
                  where: { userId, monthKey, audioCount: { lte: maxAllowedBefore } },
                  data: { audioCount: { increment: count } },
                })
              : await tx.monthlyQuotaUsage.updateMany({
                  where: { userId, monthKey, documentCount: { lte: maxAllowedBefore } },
                  data: { documentCount: { increment: count } },
                });

      if (updated.count === 0) {
        return { allowed: false as const };
      }

      return {
        allowed: true as const,
        isPro: false,
        isPaid: true,
        plan: "STARTER" as PlanTier,
        dateKey: monthKey,
        reservedCount: count,
      };
    }

    const freeLimit =
      kind === "IMAGE"
        ? env.freeDailyImageLimit
        : kind === "VIDEO"
          ? env.freeDailyVideoLimit
          : kind === "AUDIO"
            ? env.freeDailyAudioLimit
            : env.freeDailyDocumentLimit;

    if (count > freeLimit) {
      return { allowed: false as const };
    }

    await tx.dailyQuotaUsage.upsert({
      where: { userId_dateKey: { userId, dateKey } },
      update: {},
      create: {
        userId,
        dateKey,
        imageCount: 0,
        videoCount: 0,
        documentCount: 0,
        audioCount: 0,
      },
    });

    const maxAllowedBefore = freeLimit - count;
    const updated =
      kind === "IMAGE"
        ? await tx.dailyQuotaUsage.updateMany({
            where: {
              userId,
              dateKey,
              imageCount: { lte: maxAllowedBefore },
            },
            data: { imageCount: { increment: count } },
          })
        : kind === "VIDEO"
          ? await tx.dailyQuotaUsage.updateMany({
              where: {
                userId,
                dateKey,
                videoCount: { lte: maxAllowedBefore },
              },
              data: { videoCount: { increment: count } },
            })
          : kind === "AUDIO"
            ? await tx.dailyQuotaUsage.updateMany({
                where: {
                  userId,
                  dateKey,
                  audioCount: { lte: maxAllowedBefore },
                },
                data: { audioCount: { increment: count } },
              })
            : await tx.dailyQuotaUsage.updateMany({
                where: {
                  userId,
                  dateKey,
                  documentCount: { lte: maxAllowedBefore },
                },
                data: { documentCount: { increment: count } },
              });

    if (updated.count === 0) {
      return { allowed: false as const };
    }

    return {
      allowed: true as const,
      isPro: false,
      isPaid: false,
      plan: "FREE" as PlanTier,
      dateKey,
      reservedCount: count,
    };
  });

  if (!reserved.allowed) {
    const summary = await getBillingAndQuotaSummary(userId);
    return { allowed: false, summary };
  }

  return reserved;
}

export async function refundDailyQuota(
  userId: string,
  kind: QuotaMediaKind,
  periodKey: string,
  count = 1
): Promise<void> {
  if (!userId || !periodKey || count <= 0) return;
  const isMonthlyKey = /^\d{4}-\d{2}$/.test(periodKey);
  try {
    if (isMonthlyKey) {
      if (kind === "IMAGE") {
        await prisma.monthlyQuotaUsage.updateMany({
          where: { userId, monthKey: periodKey, imageCount: { gte: count } },
          data: { imageCount: { decrement: count } },
        });
      } else if (kind === "VIDEO") {
        await prisma.monthlyQuotaUsage.updateMany({
          where: { userId, monthKey: periodKey, videoCount: { gte: count } },
          data: { videoCount: { decrement: count } },
        });
      } else if (kind === "AUDIO") {
        await prisma.monthlyQuotaUsage.updateMany({
          where: { userId, monthKey: periodKey, audioCount: { gte: count } },
          data: { audioCount: { decrement: count } },
        });
      } else {
        await prisma.monthlyQuotaUsage.updateMany({
          where: { userId, monthKey: periodKey, documentCount: { gte: count } },
          data: { documentCount: { decrement: count } },
        });
      }
      return;
    }

    if (kind === "IMAGE") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey: periodKey, imageCount: { gte: count } },
        data: { imageCount: { decrement: count } },
      });
    } else if (kind === "VIDEO") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey: periodKey, videoCount: { gte: count } },
        data: { videoCount: { decrement: count } },
      });
    } else if (kind === "AUDIO") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey: periodKey, audioCount: { gte: count } },
        data: { audioCount: { decrement: count } },
      });
    } else {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey: periodKey, documentCount: { gte: count } },
        data: { documentCount: { decrement: count } },
      });
    }
  } catch {
    // non-fatal refund guard
  }
}

export async function requirePaidFeature(
  userId: string,
  featureLabel: string
): Promise<{ allowed: true; summary: BillingQuotaSummary } | { allowed: false; response: NextResponse }> {
  const summary = await getBillingAndQuotaSummary(userId);
  if (summary.isPaid) {
    return { allowed: true, summary };
  }
  return {
    allowed: false,
    response: NextResponse.json(
      {
        error: {
          code: "SUBSCRIPTION_REQUIRED",
          message: `${featureLabel} is available on Starter (₹${summary.tiers.starter.inr} · ~$${summary.tiers.starter.usdApprox}/mo) and Pro Unlimited (₹${summary.tiers.pro.inr} · ~$${summary.tiers.pro.usdApprox}/mo).`,
          upgradeUrl: "/billing",
          billing: summary,
        },
      },
      { status: 402 }
    ),
  };
}

export function quotaExceededResponse(
  kind: QuotaMediaKind,
  summary: BillingQuotaSummary
): NextResponse {
  const limit =
    kind === "IMAGE"
      ? summary.quota.imageLimit
      : kind === "VIDEO"
        ? summary.quota.videoLimit
        : kind === "AUDIO"
          ? summary.quota.audioLimit
          : summary.quota.documentLimit;
  const used =
    kind === "IMAGE"
      ? summary.quota.imageUsed
      : kind === "VIDEO"
        ? summary.quota.videoUsed
        : kind === "AUDIO"
          ? summary.quota.audioUsed
          : summary.quota.documentUsed;
  const noun =
    kind === "IMAGE"
      ? "images"
      : kind === "VIDEO"
        ? "videos"
        : kind === "AUDIO"
          ? "audio tracks"
          : "documents";

  const message =
    summary.plan === "STARTER"
      ? `Starter monthly allowance reached (${used}/${limit} ${noun} this month). Upgrade to Pro Unlimited (₹${summary.tiers.pro.inr} · ~$${summary.tiers.pro.usdApprox}/mo via YouPI-PG UPI) for unlimited runs & 250 MB storage.`
      : `Daily free limit reached (${used}/${limit} ${noun} today). Upgrade to Starter (₹${summary.tiers.starter.inr} · ~$${summary.tiers.starter.usdApprox}/mo) or Pro Unlimited (₹${summary.tiers.pro.inr} · ~$${summary.tiers.pro.usdApprox}/mo via YouPI-PG UPI).`;

  return NextResponse.json(
    {
      error: {
        code: "SUBSCRIPTION_REQUIRED",
        message,
        upgradeUrl: "/billing",
        billing: summary,
      },
    },
    { status: 402 }
  );
}
