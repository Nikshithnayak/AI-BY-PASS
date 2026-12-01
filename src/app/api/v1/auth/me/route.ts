import { NextResponse } from "next/server";
import { getOptionalAuthContext } from "@/lib/auth/session";
import { getBillingAndQuotaSummary, isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { env } from "@/lib/env";
import { getWorkspaceStorageUsedBytes } from "@/lib/workspace-usage";

export async function GET() {
  const ctx = await getOptionalAuthContext();
  const publicTiers = {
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
  };

  if (!ctx) {
    return NextResponse.json({
      authenticated: false,
      isGuest: false,
      isAdmin: false,
      user: null,
      workspace: null,
      billing: null,
      googleOAuthConfigured: env.googleOAuthEnabled,
      neuralInpaintEnabled: env.neuralInpaintEnabled,
      tiers: publicTiers,
      freeLimits: {
        images: env.freeDailyImageLimit,
        videos: env.freeDailyVideoLimit,
        documents: env.freeDailyDocumentLimit,
        audio: env.freeDailyAudioLimit,
      },
    });
  }

  const [billing, storageUsedBytes] = await Promise.all([
    getBillingAndQuotaSummary(ctx.user.id),
    getWorkspaceStorageUsedBytes(ctx.workspace.id),
  ]);

  return NextResponse.json({
    authenticated: true,
    isGuest: ctx.user.isGuest,
    isAdmin: !ctx.user.isGuest && isUnlimitedAdminEmail(ctx.user.email),
    user: ctx.user,
    workspace: {
      ...ctx.workspace,
      storageUsedBytes,
    },
    billing,
    googleOAuthConfigured: env.googleOAuthEnabled,
    neuralInpaintEnabled: env.neuralInpaintEnabled,
    tiers: billing.tiers,
    freeLimits: {
      images: env.freeDailyImageLimit,
      videos: env.freeDailyVideoLimit,
      documents: env.freeDailyDocumentLimit,
      audio: env.freeDailyAudioLimit,
    },
  });
}
