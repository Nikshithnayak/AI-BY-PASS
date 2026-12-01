import { prisma } from "@/lib/db";

/**
 * Persistent database-backed sliding-window rate limiter so auth/guest/text
 * limits survive Railway container restarts cleanly.
 */
export async function checkPersistentRateLimit(
  key: string,
  maxRequests: number,
  windowMs = 60_000
): Promise<{ allowed: boolean; retryAfterSeconds: number; count: number }> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);

  try {
    // Opportunistic expired-bucket cleanup (~1% of checks)
    if (Math.random() < 0.01) {
      void prisma.rateLimitBucket
        .deleteMany({ where: { resetAt: { lt: now } } })
        .catch(() => { });
    }

    return await prisma.$transaction(async (tx) => {
      const existing = await tx.rateLimitBucket.findUnique({ where: { key } });
      if (!existing || existing.resetAt <= now) {
        await tx.rateLimitBucket.upsert({
          where: { key },
          update: { count: 1, resetAt: nextReset },
          create: { key, count: 1, resetAt: nextReset },
        });
        return { allowed: true, retryAfterSeconds: 0, count: 1 };
      }

      const nextCount = existing.count + 1;
      await tx.rateLimitBucket.update({
        where: { key },
        data: { count: nextCount },
      });

      if (nextCount > maxRequests) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((existing.resetAt.getTime() - now.getTime()) / 1000)
        );
        return { allowed: false, retryAfterSeconds, count: nextCount };
      }
      return { allowed: true, retryAfterSeconds: 0, count: nextCount };
    });
  } catch {
    return { allowed: true, retryAfterSeconds: 0, count: 1 };
  }
}
