import { NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!isUnlimitedAdminEmail(auth.ctx.user.email)) {
    return apiError(403, "FORBIDDEN", "Administrator access required.");
  }

  const [
    registeredUsers,
    guestUsers,
    starterSubscribers,
    proSubscribers,
    totalMediaAssets,
    totalCleanVersions,
    totalJobs,
    jobsByStatus,
    recentUsers,
    recentFailedJobs,
    recentSubscriptions,
    storageAgg,
    versionStorageAgg,
  ] = await Promise.all([
    prisma.user.count({ where: { isGuest: false } }),
    prisma.user.count({ where: { isGuest: true } }),
    prisma.subscription.count({ where: { plan: "STARTER", status: "ACTIVE" } }),
    prisma.subscription.count({ where: { plan: "PRO", status: "ACTIVE" } }),
    prisma.mediaAsset.count(),
    prisma.mediaVersion.count(),
    prisma.processingJob.count(),
    prisma.processingJob.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { isGuest: false },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        email: true,
        name: true,
        emailVerifiedAt: true,
        createdAt: true,
        subscription: {
          select: {
            plan: true,
            status: true,
            provider: true,
            currentPeriodEnd: true,
          },
        },
        _count: {
          select: {
            mediaAssets: true,
            processingJobs: true,
          },
        },
      },
    }),
    prisma.processingJob.findMany({
      where: { status: "FAILED" },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        jobType: true,
        errorMessage: true,
        createdAt: true,
        asset: { select: { originalName: true, mediaType: true } },
      },
    }),
    prisma.subscription.findMany({
      where: { plan: { in: ["STARTER", "PRO"] } },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        plan: true,
        status: true,
        provider: true,
        amountUsdCents: true,
        updatedAt: true,
        user: { select: { email: true, name: true } },
      },
    }),
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true } }),
    prisma.mediaVersion.aggregate({ _sum: { sizeBytes: true } }),
  ]);

  const totalBytesStored =
    (storageAgg._sum.sizeBytes ?? 0) + (versionStorageAgg._sum.sizeBytes ?? 0);

  return NextResponse.json({
    metrics: {
      totalUsers: registeredUsers,
      registeredUsers,
      guestUsers,
      starterSubscribers,
      proSubscribers,
      estimatedMonthlyUsd: (
        (starterSubscribers * env.stripeStarterAmountCents +
          proSubscribers * env.stripeProAmountCents) /
        100
      ).toFixed(2),
      totalAssets: totalMediaAssets,
      totalMediaAssets,
      totalCleanVersions,
      totalJobs,
      totalStorageBytes: totalBytesStored,
      totalBytesStored,
      jobsByStatus: jobsByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
    },
    integrations: {
      storageDriver: env.storageDriver,
      r2Configured: Boolean(env.s3Endpoint && env.s3Bucket && env.s3AccessKeyId),
      emailDriver: env.emailProvider,
      googleOAuthEnabled: env.googleOAuthEnabled,
      stripeEnabled: env.stripeEnabled,
      neuralInpaintEnabled: env.neuralInpaintEnabled,
    },
    recentPayments: recentSubscriptions.map((sub) => {
      const cents =
        sub.amountUsdCents ||
        (sub.plan === "STARTER" ? env.stripeStarterAmountCents : env.stripeProAmountCents);
      return {
        id: sub.id,
        provider: sub.provider || "stripe",
        plan: sub.plan,
        amount: (cents / 100).toFixed(2),
        currency: "USD",
        status: sub.status,
        createdAt: sub.updatedAt.toISOString(),
        user: sub.user,
      };
    }),
    recentUsers,
    recentFailedJobs,
  });
}
