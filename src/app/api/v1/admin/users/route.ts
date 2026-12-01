import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { activateSubscriptionPlan } from "@/lib/billing/providers";
import { isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const AdminPlanUpdateSchema = z.object({
  email: z.string().trim().email(),
  plan: z.enum(["FREE", "STARTER", "PRO"]),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  if (!isUnlimitedAdminEmail(auth.ctx.user.email)) {
    return apiError(403, "FORBIDDEN", "Administrator access required.");
  }

  const body = await req.json().catch(() => null);
  const parsed = AdminPlanUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Provide valid user email and plan tier.");
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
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
    provider: "admin-unlimited",
  });

  return NextResponse.json({
    ok: true,
    email: user.email,
    plan: parsed.data.plan,
  });
}
