import { prisma } from "@/lib/db";

export async function getWorkspaceStorageUsedBytes(
  workspaceId: string
): Promise<number> {
  const [assetsAgg, versionsAgg] = await Promise.all([
    prisma.mediaAsset.aggregate({
      where: { workspaceId },
      _sum: { sizeBytes: true },
    }),
    prisma.mediaVersion.aggregate({
      where: { asset: { workspaceId } },
      _sum: { sizeBytes: true },
    }),
  ]);
  return (assetsAgg._sum.sizeBytes || 0) + (versionsAgg._sum.sizeBytes || 0);
}
