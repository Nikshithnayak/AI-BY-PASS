import { isSubscriptionActive, isUnlimitedAdminEmail } from "@/lib/billing/quota";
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
    Array.from(keys).map((key) => storage.deleteObject(key).catch(() => { }))
  );
}

/**
 * Deletes archived media assets past their plan's retention window:
 * - Free accounts: 48 hours (env.archiveRetentionHours)
 * - Active Pro subscribers: 30 days / 720 hours (env.proArchiveRetentionHours)
 * Removing both local/S3 storage objects and cascading database records.
 */
export async function cleanupExpiredMediaAssets(options?: {
  now?: Date;
  maxAgeHours?: number;
  proMaxAgeHours?: number;
}): Promise<number> {
  const now = options?.now ?? new Date();
  const freeMaxAgeHours = options?.maxAgeHours ?? env.archiveRetentionHours;
  const proMaxAgeHours =
    options?.proMaxAgeHours ??
    (options?.maxAgeHours !== undefined
      ? options.maxAgeHours
      : env.proArchiveRetentionHours);

  const freeCutoff = new Date(now.getTime() - freeMaxAgeHours * 60 * 60 * 1000);
  const proCutoff = new Date(now.getTime() - proMaxAgeHours * 60 * 60 * 1000);

  const candidateAssets = await prisma.mediaAsset.findMany({
    where: {
      createdAt: {
        lte: freeCutoff,
      },
    },
    select: {
      id: true,
      createdAt: true,
      storageKey: true,
      thumbnailKey: true,
      versions: {
        select: {
          storageKey: true,
          thumbnailKey: true,
        },
      },
      uploadedBy: {
        select: {
          email: true,
          subscription: {
            select: { plan: true, status: true, currentPeriodEnd: true },
          },
        },
      },
      workspace: {
        select: {
          owner: {
            select: {
              email: true,
              subscription: {
                select: { plan: true, status: true, currentPeriodEnd: true },
              },
            },
          },
        },
      },
    },
  });

  const expiredAssets = candidateAssets.filter((asset) => {
    const ownerEmail =
      asset.workspace?.owner?.email ?? asset.uploadedBy?.email ?? null;
    if (isUnlimitedAdminEmail(ownerEmail)) {
      return false;
    }
    const ownerSub =
      asset.workspace?.owner?.subscription ?? asset.uploadedBy?.subscription ?? null;
    const isPro = isSubscriptionActive(ownerSub, now);
    const cutoff = isPro ? proCutoff : freeCutoff;
    return asset.createdAt <= cutoff;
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
    freeRetentionHours: freeMaxAgeHours,
    proRetentionHours: proMaxAgeHours,
    freeCutoffIso: freeCutoff.toISOString(),
  });

  return deleted.count;
}

/**
 * Rate-limited opportunistic trigger safe to invoke on hot API routes.
 */
export async function maybeRunArchiveCleanup(): Promise<void> {
  const nowMs = Date.now();
  if (inflightCleanup) {
    await inflightCleanup.catch(() => { });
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
