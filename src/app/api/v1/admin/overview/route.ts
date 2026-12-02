import { NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

interface ManualUtrClaim {
  id: string;
  userId: string;
  email: string;
  plan: "STARTER" | "PRO";
  amount: string;
  currency: string;
  orderId: string | null;
  paymentId: string | null;
  utr: string;
  submittedAt: string;
}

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
    utrSubmittedLogs,
    utrApprovedLogs,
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
    prisma.auditLog.findMany({
      where: { action: "YOUPI_MANUAL_UTR_SUBMITTED" },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, targetId: true, detailJson: true, createdAt: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "YOUPI_MANUAL_UTR_APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { targetId: true, detailJson: true },
    }),
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true } }),
    prisma.mediaVersion.aggregate({ _sum: { sizeBytes: true } }),
  ]);

  const approvedKeys = new Set<string>();
  for (const row of utrApprovedLogs) {
    if (row.targetId) approvedKeys.add(row.targetId);
    try {
      const parsed = JSON.parse(row.detailJson) as { paymentId?: string; orderId?: string };
      if (parsed.paymentId) approvedKeys.add(parsed.paymentId);
      if (parsed.orderId) approvedKeys.add(parsed.orderId);
    } catch {}
  }

  const pendingManualUpi: ManualUtrClaim[] = [];
  for (const row of utrSubmittedLogs) {
    try {
      const d = JSON.parse(row.detailJson) as Partial<ManualUtrClaim>;
      const refKey = d.paymentId || row.targetId || d.orderId || row.id;
      if (approvedKeys.has(refKey) || (d.orderId && approvedKeys.has(d.orderId))) continue;
      pendingManualUpi.push({
        id: row.id,
        userId: d.userId || "",
        email: d.email || "",
        plan: d.plan === "STARTER" ? "STARTER" : "PRO",
        amount: d.amount || (d.plan === "STARTER" ? env.youpiStarterAmount : env.youpiProAmount),
        currency: d.currency || env.youpiCurrency,
        orderId: d.orderId || null,
        paymentId: d.paymentId || null,
        utr: d.utr || "",
        submittedAt: d.submittedAt || row.createdAt.toISOString(),
      });
    } catch {}
  }

  const totalBytesStored =
    (storageAgg._sum.sizeBytes ?? 0) + (versionStorageAgg._sum.sizeBytes ?? 0);

  return NextResponse.json({
    metrics: {
      totalUsers: registeredUsers,
      registeredUsers,
      guestUsers,
      starterSubscribers,
      proSubscribers,
      estimatedMonthlyInr:
        starterSubscribers * Number(env.youpiStarterAmount) +
        proSubscribers * Number(env.youpiProAmount),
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
      youpiEnabled: env.youpiEnabled,
      youpiPaymentMethod: env.youpiPaymentMethod,
      stripeEnabled: env.stripeEnabled,
      razorpayEnabled: env.razorpayEnabled,
      neuralInpaintEnabled: env.neuralInpaintEnabled,
    },
    pendingManualUpi,
    recentPayments: recentSubscriptions.map((sub) => ({
      id: sub.id,
      provider: sub.provider || "youpi-pg",
      plan: sub.plan,
      amount: sub.plan === "STARTER" ? env.youpiStarterAmount : env.youpiProAmount,
      currency: env.youpiCurrency,
      status: sub.status,
      createdAt: sub.updatedAt.toISOString(),
      user: sub.user,
    })),
    recentUsers,
    recentFailedJobs,
  });
}
