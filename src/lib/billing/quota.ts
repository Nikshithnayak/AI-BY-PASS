import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export type QuotaMediaKind = "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";

export interface BillingQuotaSummary {
  plan: "FREE" | "PRO";
  status: string;
  provider: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  isPro: boolean;
  priceUsdCents: number;
  quota: {
    dateKey: string;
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
  gateways: {
    youpiEnabled: boolean;
    youpiPaymentMethod: "UPI" | "MANUAL_UPI";
    youpiAmount: string;
    youpiCurrency: string;
  };
}

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcResetIso(now = new Date()): string {
  const tomorrow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return tomorrow.toISOString();
}

export function isUnlimitedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return env.adminUnlimitedEmails.has(email.trim().toLowerCase());
}

export function isSubscriptionActive(
  sub: {
    plan: string;
    status: string;
    currentPeriodEnd: Date | null;
  } | null,
  now = new Date()
): boolean {
  if (!sub) return false;
  if (sub.plan !== "PRO" || sub.status !== "ACTIVE") return false;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd <= now) return false;
  return true;
}

export async function getBillingAndQuotaSummary(
  userId: string
): Promise<BillingQuotaSummary> {
  const now = new Date();
  const dateKey = getUtcDateKey(now);
  const [user, sub, usage] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.dailyQuotaUsage.findUnique({
      where: { userId_dateKey: { userId, dateKey } },
    }),
  ]);

  const isAdmin = isUnlimitedAdminEmail(user?.email);
  const isPro = isAdmin || isSubscriptionActive(sub, now);
  const imageUsed = usage?.imageCount ?? 0;
  const videoUsed = usage?.videoCount ?? 0;
  const documentUsed = usage?.documentCount ?? 0;
  const audioUsed = usage?.audioCount ?? 0;
  const imageLimit = env.freeDailyImageLimit;
  const videoLimit = env.freeDailyVideoLimit;
  const documentLimit = env.freeDailyDocumentLimit;
  const audioLimit = env.freeDailyAudioLimit;

  return {
    plan: isPro ? "PRO" : "FREE",
    status: isPro ? "ACTIVE" : sub?.status || "INACTIVE",
    provider: isAdmin ? "admin-unlimited" : (sub?.provider ?? null),
    currentPeriodEnd: isAdmin ? null : (sub?.currentPeriodEnd?.toISOString() ?? null),
    cancelAtPeriodEnd: isAdmin ? false : Boolean(sub?.cancelAtPeriodEnd),
    isPro,
    priceUsdCents: 100,
    quota: {
      dateKey,
      resetsAt: getUtcResetIso(now),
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
    gateways: {
      youpiEnabled: env.youpiEnabled,
      youpiPaymentMethod: env.youpiPaymentMethod,
      youpiAmount: env.youpiAmount,
      youpiCurrency: env.youpiCurrency,
    },
  };
}

export type QuotaReservationResult =
  | {
      allowed: true;
      isPro: boolean;
      dateKey: string;
      reservedCount: number;
    }
  | {
      allowed: false;
      summary: BillingQuotaSummary;
    };

/**
 * Atomically checks active Pro status or reserves `count` daily quota slots
 * for the authenticated user on today's UTC dateKey.
 */
export async function reserveDailyQuota(
  userId: string,
  kind: QuotaMediaKind,
  count = 1
): Promise<QuotaReservationResult> {
  const now = new Date();
  const dateKey = getUtcDateKey(now);
  const limit =
    kind === "IMAGE"
      ? env.freeDailyImageLimit
      : kind === "VIDEO"
        ? env.freeDailyVideoLimit
        : kind === "AUDIO"
          ? env.freeDailyAudioLimit
          : env.freeDailyDocumentLimit;

  const reserved = await prisma.$transaction(async (tx) => {
    const [user, sub] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { email: true } }),
      tx.subscription.findUnique({ where: { userId } }),
    ]);
    if (isUnlimitedAdminEmail(user?.email) || isSubscriptionActive(sub, now)) {
      return { allowed: true as const, isPro: true, dateKey, reservedCount: 0 };
    }

    if (count > limit) {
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

    const maxAllowedBefore = limit - count;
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

    return { allowed: true as const, isPro: false, dateKey, reservedCount: count };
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
  dateKey: string,
  count = 1
): Promise<void> {
  if (!userId || !dateKey || count <= 0) return;
  try {
    if (kind === "IMAGE") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey, imageCount: { gte: count } },
        data: { imageCount: { decrement: count } },
      });
    } else if (kind === "VIDEO") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey, videoCount: { gte: count } },
        data: { videoCount: { decrement: count } },
      });
    } else if (kind === "AUDIO") {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey, audioCount: { gte: count } },
        data: { audioCount: { decrement: count } },
      });
    } else {
      await prisma.dailyQuotaUsage.updateMany({
        where: { userId, dateKey, documentCount: { gte: count } },
        data: { documentCount: { decrement: count } },
      });
    }
  } catch {
    // non-fatal refund guard
  }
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
        ? "video"
        : kind === "AUDIO"
          ? "audio tracks"
          : "documents";
  return NextResponse.json(
    {
      error: {
        code: "SUBSCRIPTION_REQUIRED",
        message: `Daily free limit reached (${used}/${limit} ${noun} today). Upgrade to Pro ($1/mo via YouPI-PG UPI) for unlimited cleaning, 250 MB storage, 1-month retention & priority queue.`,
        upgradeUrl: "/billing",
        billing: summary,
      },
    },
    { status: 402 }
  );
}
