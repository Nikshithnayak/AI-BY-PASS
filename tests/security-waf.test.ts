import { afterAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { cleanupExpiredMediaAssets } from "@/lib/archive-cleanup";
import { getBillingAndQuotaSummary, isUnlimitedAdminEmail, reserveDailyQuota } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";
import { checkSlidingRateLimit, inspectWafTarget, isValidCsrfOrigin } from "@/lib/security/waf";
import { sanitizeNextPath } from "@/lib/auth/safe-next";

describe("SafeLine-style WAF, OWASP headers/CSRF & Unlimited Admin Access", () => {
  const createdEmails: string[] = [];

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
  });

  it("blocks SQL injection, XSS, path traversal, and scanner probes in WAF", () => {
    expect(inspectWafTarget("/.env", "")).toEqual({ blocked: true, rule: "SCANNER_PROBE" });
    expect(inspectWafTarget("/wp-login.php", "")).toEqual({ blocked: true, rule: "SCANNER_PROBE" });
    expect(inspectWafTarget("/api/v1/media/../../etc/passwd", "")).toEqual({
      blocked: true,
      rule: "PATH_TRAVERSAL",
    });
    expect(inspectWafTarget("/library", "?q=1%27%20or%201%3D1")).toEqual({
      blocked: true,
      rule: "SQL_INJECTION",
    });
    expect(inspectWafTarget("/", "?name=%3Cscript%3Ealert(1)%3C%2Fscript%3E")).toEqual({
      blocked: true,
      rule: "XSS_PAYLOAD",
    });
    expect(inspectWafTarget("/api/v1/health", "")).toEqual({ blocked: false });
  });

  it("validates CSRF origin on mutating API calls and enforces sliding rate limits", () => {
    expect(
      isValidCsrfOrigin({
        method: "POST",
        pathname: "/api/v1/uploads/presign",
        originHeader: "https://evil-attacker.example",
        hostHeader: "www.aicontentremover.in",
      })
    ).toBe(false);

    expect(
      isValidCsrfOrigin({
        method: "POST",
        pathname: "/api/v1/uploads/presign",
        originHeader: "https://www.aicontentremover.in",
        hostHeader: "www.aicontentremover.in",
      })
    ).toBe(true);

    // Reject cross-site Sec-Fetch-Site or foreign Referer even when Origin header is omitted
    expect(
      isValidCsrfOrigin({
        method: "POST",
        pathname: "/api/v1/uploads/presign",
        originHeader: null,
        hostHeader: "www.aicontentremover.in",
        secFetchSite: "cross-site",
      })
    ).toBe(false);

    expect(
      isValidCsrfOrigin({
        method: "POST",
        pathname: "/api/v1/uploads/presign",
        originHeader: null,
        hostHeader: "www.aicontentremover.in",
        refererHeader: "https://evil.example/form.html",
      })
    ).toBe(false);

    // Block open redirect payloads (//evil.com, /\evil.com, external origins)
    expect(sanitizeNextPath("/billing")).toBe("/billing");
    expect(sanitizeNextPath("/login?verified=1#top")).toBe("/login?verified=1#top");
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");

    const key = `test-rate-${Date.now()}`;
    expect(checkSlidingRateLimit(key, 2, 60_000, 1000).allowed).toBe(true);
    expect(checkSlidingRateLimit(key, 2, 60_000, 1001).allowed).toBe(true);
    const third = checkSlidingRateLimit(key, 2, 60_000, 1002);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("grants permanent unlimited access & retention immunity to nikshithnayak6@gmail.com", async () => {
    expect(isUnlimitedAdminEmail("nikshithnayak6@gmail.com")).toBe(true);
    expect(isUnlimitedAdminEmail("NIKSHITHNAYAK6@GMAIL.COM")).toBe(true);
    expect(isUnlimitedAdminEmail("random-user@example.com")).toBe(false);

    const existing = await prisma.user.findUnique({
      where: { email: "nikshithnayak6@gmail.com" },
      select: { id: true },
    });

    const userId =
      existing?.id ??
      (
        await prisma.user.create({
          data: {
            email: "nikshithnayak6@gmail.com",
            name: "Nikshith Owner",
            role: "ADMIN",
          },
        })
      ).id;

    if (!existing) {
      createdEmails.push("nikshithnayak6@gmail.com");
    }

    const summary = await getBillingAndQuotaSummary(userId);
    expect(summary.isPro).toBe(true);
    expect(summary.plan).toBe("PRO");
    expect(summary.provider).toBe("admin-unlimited");

    const r1 = await reserveDailyQuota(userId, "IMAGE", 1);
    const r2 = await reserveDailyQuota(userId, "VIDEO", 1);
    const r3 = await reserveDailyQuota(userId, "DOCUMENT", 1);
    expect(r1.allowed && r1.isPro).toBe(true);
    expect(r2.allowed && r2.isPro).toBe(true);
    expect(r3.allowed && r3.isPro).toBe(true);

    // Ensure owner assets are preserved even if cleanup runs for >30d old records
    const ws = await prisma.workspace.create({
      data: {
        name: "Owner Unlimited WS",
        slug: `owner-ws-${Date.now()}`,
        ownerId: userId,
      },
    });
    const oldAdminAsset = await prisma.mediaAsset.create({
      data: {
        workspaceId: ws.id,
        uploadedById: userId,
        mediaType: "IMAGE",
        originalName: "owner-keep.png",
        mimeType: "image/png",
        format: "png",
        sizeBytes: 10,
        sha256: `owner-keep-${Date.now()}`,
        storageKey: `workspaces/${ws.id}/originals/keep.png`,
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      },
    });

    await cleanupExpiredMediaAssets({ now: new Date() });
    const stillThere = await prisma.mediaAsset.findUnique({
      where: { id: oldAdminAsset.id },
    });
    expect(stillThere).not.toBeNull();
    await prisma.workspace.delete({ where: { id: ws.id } });
  });

  it("serves security.txt and enforces DB-backed persistent rate limits", async () => {
    const secTxt = fs.readFileSync(
      path.resolve("public/.well-known/security.txt"),
      "utf8"
    );
    expect(secTxt).toContain("Contact:");

    const bucketKey = `test-db-rl-${Date.now()}`;
    const first = await checkPersistentRateLimit(bucketKey, 2, 60_000);
    const second = await checkPersistentRateLimit(bucketKey, 2, 60_000);
    const third = await checkPersistentRateLimit(bucketKey, 2, 60_000);
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    await prisma.rateLimitBucket.delete({ where: { key: bucketKey } });
  });
});
