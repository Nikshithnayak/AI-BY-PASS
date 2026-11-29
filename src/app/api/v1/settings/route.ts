import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { clearCachedStudioContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getStorageProvider } from "@/lib/storage";
import { getWorkspaceStorageUsedBytes } from "@/lib/workspace-usage";

const UpdateSettingsSchema = z.object({
  workspaceName: z.string().trim().min(2).max(80).optional(),
  defaultStripMetadata: z.boolean().optional(),
  preserveColorProfile: z.boolean().optional(),
  retentionDays: z.number().int().min(1).max(3650).optional(),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  const [settings, storageUsedBytes, assetCount, versionCount] = await Promise.all([
    prisma.userSetting.findUnique({ where: { userId: auth.ctx.user.id } }),
    getWorkspaceStorageUsedBytes(auth.ctx.workspace.id),
    prisma.mediaAsset.count({ where: { workspaceId: auth.ctx.workspace.id } }),
    prisma.mediaVersion.count({
      where: { asset: { workspaceId: auth.ctx.workspace.id } },
    }),
  ]);

  return NextResponse.json({
    workspace: auth.ctx.workspace,
    settings,
    storage: {
      driver: env.storageDriver,
      usedBytes: storageUsedBytes,
      quotaBytes: auth.ctx.workspace.storageQuotaBytes,
      assetCount,
      versionCount,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = UpdateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid settings input");
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.workspaceName) {
      await tx.workspace.update({
        where: { id: auth.ctx.workspace.id },
        data: { name: parsed.data.workspaceName },
      });
    }
    if (
      parsed.data.defaultStripMetadata !== undefined ||
      parsed.data.preserveColorProfile !== undefined ||
      parsed.data.retentionDays !== undefined
    ) {
      await tx.userSetting.upsert({
        where: { userId: auth.ctx.user.id },
        update: {
          ...(parsed.data.defaultStripMetadata !== undefined
            ? { defaultStripMetadata: parsed.data.defaultStripMetadata }
            : {}),
          ...(parsed.data.preserveColorProfile !== undefined
            ? { preserveColorProfile: parsed.data.preserveColorProfile }
            : {}),
          ...(parsed.data.retentionDays !== undefined
            ? { retentionDays: parsed.data.retentionDays }
            : {}),
        },
        create: {
          userId: auth.ctx.user.id,
          defaultStripMetadata: parsed.data.defaultStripMetadata ?? true,
          preserveColorProfile: parsed.data.preserveColorProfile ?? true,
          retentionDays: parsed.data.retentionDays ?? 90,
        },
      });
    }
  });

  clearCachedStudioContext();
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  const assets = await prisma.mediaAsset.findMany({
    where: { workspaceId: auth.ctx.workspace.id },
    include: { versions: true },
  });

  const keys = new Set<string>();
  for (const a of assets) {
    keys.add(a.storageKey);
    if (a.thumbnailKey) keys.add(a.thumbnailKey);
    for (const v of a.versions) {
      keys.add(v.storageKey);
      if (v.thumbnailKey) keys.add(v.thumbnailKey);
    }
  }

  const storage = getStorageProvider();
  await Promise.all(
    Array.from(keys).map((k) => storage.deleteObject(k).catch(() => {}))
  );

  await prisma.mediaAsset.deleteMany({
    where: { workspaceId: auth.ctx.workspace.id },
  });

  return NextResponse.json({ ok: true, deletedAssets: assets.length });
}
