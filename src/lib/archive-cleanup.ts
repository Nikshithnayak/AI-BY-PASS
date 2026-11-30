import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getStorageProvider } from "@/lib/storage";

const CLEANUP_THROTTLE_MS = 5 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

let lastCleanupAtMs = 0;
let inflightCleanup: Promise<number> | null = null;
let periodicTimer: ReturnType<typeof setInterval> | null = null;

interface AssetWithKeys {
  id: string;
  storageKey: string;
  thumbnailKey: string | null;
  versions: Array<{
    storageKey: string;
    thumbnailKey: string | null;
  }>;
}

export async function deleteStorageObjectsForAssets(
  assets: AssetWithKeys[]
): Promise<void> {
  if (assets.length === 0) return;

  const keys = new Set<string>();
  for (const asset of assets) {
    keys.add(asset.storageKey);
    if (asset.thumbnailKey) keys.add(asset.thumbnailKey);
    for (const version of asset.versions) {
      keys.add(version.storageKey);
      if (version.thumbnailKey) keys.add(version.thumbnailKey);
    }
  }

  const storage = getStorageProvider();
  await Promise.all(
    Array.from(keys).map((key) => storage.deleteObject(key).catch(() => {}))
  );
}

/**
 * Deletes archived media assets whose age exceeds retentionHours (default 48h),
 * removing both local/S3 storage objects and cascading database records.
 */
export async function cleanupExpiredMediaAssets(options?: {
  now?: Date;
  maxAgeHours?: number;
}): Promise<number> {
  const now = options?.now ?? new Date();
  const maxAgeHours = options?.maxAgeHours ?? env.archiveRetentionHours;
  const cutoff = new Date(now.getTime() - maxAgeHours * 60 * 60 * 1000);

  const expiredAssets = await prisma.mediaAsset.findMany({
    where: {
      createdAt: {
        lte: cutoff,
      },
    },
    select: {
      id: true,
      storageKey: true,
      thumbnailKey: true,
      versions: {
        select: {
          storageKey: true,
          thumbnailKey: true,
        },
      },
    },
  });

  if (expiredAssets.length === 0) {
    return 0;
  }

  await deleteStorageObjectsForAssets(expiredAssets);

  const deleted = await prisma.mediaAsset.deleteMany({
    where: {
      id: {
        in: expiredAssets.map((asset) => asset.id),
      },
    },
  });

  logger.info("archive.expired_purged", {
    deletedCount: deleted.count,
    retentionHours: maxAgeHours,
    cutoffIso: cutoff.toISOString(),
  });

  return deleted.count;
}

/**
 * Rate-limited opportunistic trigger safe to invoke on hot API routes.
 */
export async function maybeRunArchiveCleanup(): Promise<void> {
  const nowMs = Date.now();
  if (inflightCleanup) {
    await inflightCleanup.catch(() => {});
    return;
  }
  if (nowMs - lastCleanupAtMs < CLEANUP_THROTTLE_MS) {
    return;
  }

  lastCleanupAtMs = nowMs;
  inflightCleanup = cleanupExpiredMediaAssets()
    .catch((err) => {
      logger.warn("archive.cleanup_failed", {
        error: err instanceof Error ? err.message : String(err),
      });
      return 0;
    })
    .finally(() => {
      inflightCleanup = null;
    });

  await inflightCleanup;
}

export function startPeriodicArchiveCleanup(): void {
  if (periodicTimer) return;
  periodicTimer = setInterval(() => {
    void maybeRunArchiveCleanup();
  }, CLEANUP_INTERVAL_MS);
  if (typeof periodicTimer.unref === "function") {
    periodicTimer.unref();
  }
}
