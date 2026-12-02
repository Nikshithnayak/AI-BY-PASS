import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { activateSubscriptionPlan } from "@/lib/billing/providers";
import { isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const AdminPlanUpdateSchema = z.object({
  email: z.string().trim().email().optional(),
  userId: z.string().trim().min(1).optional(),
  plan: z.enum(["FREE", "STARTER", "PRO"]),
  paymentId: z.string().trim().optional(),
  orderId: z.string().trim().optional(),
  utr: z.string().trim().optional(),
}).refine((val) => Boolean(val.email || val.userId), {
  message: "Provide valid user email or userId.",
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!isUnlimitedAdminEmail(auth.ctx.user.email)) {
    return apiError(403, "FORBIDDEN", "Administrator access required.");
  }

  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { email: { contains: q } },
            { name: { contains: q } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      email: true,
      name: true,
      isGuest: true,
      emailVerifiedAt: true,
      createdAt: true,
      subscription: {
        select: {
          plan: true,
          status: true,
        },
      },
      _count: {
        select: {
          mediaAssets: true,
        },
      },
      ownedWorkspaces: {
        take: 1,
        select: {
          mediaAssets: {
            select: { sizeBytes: true },
          },
        },
      },
    },
  });

  return NextResponse.json({
    users: users.map((u) => {
      const subPlan = u.subscription?.plan;
      const isActiveSub = u.subscription?.status === "ACTIVE" && (subPlan === "STARTER" || subPlan === "PRO");
      const usedBytes = (u.ownedWorkspaces[0]?.mediaAssets || []).reduce(
        (sum, asset) => sum + (asset.sizeBytes || 0),
        0
      );
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        plan: isActiveSub ? subPlan : "FREE",
        emailVerified: Boolean(u.emailVerifiedAt),
        isGuest: u.isGuest,
        createdAt: u.createdAt.toISOString(),
        assetCount: u._count.mediaAssets,
        sessionCount: 0,
        usedBytes,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!isUnlimitedAdminEmail(auth.ctx.user.email)) {
    return apiError(403, "FORBIDDEN", "Administrator access required.");
  }

  const body = await req.json().catch(() => null);
  const parsed = AdminPlanUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Provide valid user email or userId and plan tier.");
  }

  const user = await prisma.user.findUnique({
    where: parsed.data.email
      ? { email: parsed.data.email.toLowerCase() }
      : { id: parsed.data.userId },
    select: { id: true, email: true },
  });
  if (!user) {
    return apiError(404, "NOT_FOUND", "User not found.");
  }

  if (parsed.data.plan === "FREE") {
    await prisma.$transaction([
      prisma.subscription.upsert({
        where: { userId: user.id },
        update: {
          plan: "FREE",
          status: "INACTIVE",
          currentPeriodEnd: null,
        },
        create: {
          userId: user.id,
          plan: "FREE",
          status: "INACTIVE",
        },
      }),
      prisma.workspace.updateMany({
        where: { ownerId: user.id },
        data: { storageQuotaBytes: env.freeWorkspaceStorageBytes },
      }),
    ]);
    return NextResponse.json({ ok: true, email: user.email, plan: "FREE" });
  }

  await activateSubscriptionPlan({
    userId: user.id,
    plan: parsed.data.plan,
    provider: parsed.data.utr || parsed.data.paymentId ? "youpi-pg" : "admin-unlimited",
    orderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId,
  });

  if (parsed.data.paymentId || parsed.data.orderId || parsed.data.utr) {
    const workspace = await prisma.workspace.findFirst({
      where: { ownerId: user.id },
      select: { id: true },
    });
    if (workspace) {
      await prisma.auditLog.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          action: "YOUPI_MANUAL_UTR_APPROVED",
          targetType: "Subscription",
          targetId: parsed.data.paymentId || parsed.data.orderId || user.id,
          detailJson: JSON.stringify({
            approvedBy: auth.ctx.user.email,
            plan: parsed.data.plan,
            paymentId: parsed.data.paymentId || null,
            orderId: parsed.data.orderId || null,
            utr: parsed.data.utr || null,
          }),
        },
      });
    }
  }

  return NextResponse.json({
    ok: true,
    email: user.email,
    plan: parsed.data.plan,
  });
}
