import { NextResponse } from "next/server";
import { getOptionalAuthContext } from "@/lib/auth/session";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { env } from "@/lib/env";
import { getWorkspaceStorageUsedBytes } from "@/lib/workspace-usage";

export async function GET() {
  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      workspace: null,
      billing: null,
      googleOAuthConfigured: env.googleOAuthEnabled,
      freeLimits: {
        images: env.freeDailyImageLimit,
        videos: env.freeDailyVideoLimit,
        documents: env.freeDailyDocumentLimit,
      },
    });
  }

  const [billing, storageUsedBytes] = await Promise.all([
    getBillingAndQuotaSummary(ctx.user.id),
    getWorkspaceStorageUsedBytes(ctx.workspace.id),
  ]);

  return NextResponse.json({
    authenticated: true,
    user: ctx.user,
    workspace: {
      ...ctx.workspace,
      storageUsedBytes,
    },
    billing,
    googleOAuthConfigured: env.googleOAuthEnabled,
    freeLimits: {
      images: env.freeDailyImageLimit,
      videos: env.freeDailyVideoLimit,
      documents: env.freeDailyDocumentLimit,
    },
  });
}
