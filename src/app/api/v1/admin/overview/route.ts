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
    totalUsers,
    guestUsers,
    starterSubs,
    proSubs,
    totalAssets,
    jobsByStatus,
    recentUsers,
    recentFailedJobs,
    storageAgg,
    versionStorageAgg,
  ] = await Promise.all([
    prisma.user.count({ where: { isGuest: false } }),
    prisma.user.count({ where: { isGuest: true } }),
    prisma.subscription.count({ where: { plan: "STARTER", status: "ACTIVE" } }),
    prisma.subscription.count({ where: { plan: "PRO", status: "ACTIVE" } }),
    prisma.mediaAsset.count(),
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
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true } }),
    prisma.mediaVersion.aggregate({ _sum: { sizeBytes: true } }),
  ]);

  const totalStorageBytes =
    (storageAgg._sum.sizeBytes ?? 0) + (versionStorageAgg._sum.sizeBytes ?? 0);

  return NextResponse.json({
    metrics: {
      totalUsers,
      guestUsers,
      starterSubs,
      proSubs,
      estimatedMonthlyInr: starterSubs * Number(env.youpiStarterAmount) + proSubs * Number(env.youpiProAmount),
      totalAssets,
      totalStorageBytes,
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
      youpiEnabled: env.youpiEnabled,
      stripeEnabled: env.stripeEnabled,
      razorpayEnabled: env.razorpayEnabled,
      neuralInpaintEnabled: env.neuralInpaintEnabled,
    },
    recentUsers,
    recentFailedJobs,
  });
}
