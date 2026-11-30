import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cleanupExpiredMediaAssets } from "@/lib/archive-cleanup";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { LocalStorageProvider, verifySignedStorageToken } from "@/lib/storage/local";

describe("Auth hashing & private local storage", () => {
  const prevStorageDir = process.env.LOCAL_STORAGE_DIR;
  let tmpRoot = "";
  const createdUserIds: string[] = [];

  afterAll(async () => {
    process.env.LOCAL_STORAGE_DIR = prevStorageDir;
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    if (tmpRoot) {
      await fsp.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("hashes and verifies scrypt passwords safely", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("stores objects privately and verifies signed upload/download tokens", async () => {
    tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "amb-store-test-"));
    process.env.LOCAL_STORAGE_DIR = tmpRoot;
    const store = new LocalStorageProvider();

    const key = "workspaces/ws1/originals/asset1/sample.png";
    const data = Buffer.from("binary-payload");
    await store.putObject(key, data);

    const head = await store.headObject(key);
    expect(head.exists).toBe(true);
    expect(head.sizeBytes).toBe(data.length);

    const readBack = await store.getObjectBuffer(key);
    expect(readBack.equals(data)).toBe(true);

    const dlUrl = await store.createSignedDownloadUrl(key, "sample.png", 60);
    const token = dlUrl.split("/").pop()!;
    const verified = verifySignedStorageToken(token, "download");
    expect(verified.key).toBe(key);

    // Tampered token must fail
    expect(() => verifySignedStorageToken(`${token}x`, "download")).toThrow();

    await store.deleteObject(key);
    expect((await store.headObject(key)).exists).toBe(false);
  });

  it("auto-deletes archived media assets older than 48 hours while preserving newer ones", async () => {
    tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "amb-retention-test-"));
    process.env.LOCAL_STORAGE_DIR = tmpRoot;
    const store = new LocalStorageProvider();

    const ts = Date.now();
    const user = await prisma.user.create({
      data: {
        email: `retention-${ts}@example.com`,
        name: "Retention Tester",
      },
    });
    createdUserIds.push(user.id);

    const workspace = await prisma.workspace.create({
      data: {
        name: "Retention Studio",
        slug: `retention-ws-${ts}`,
        ownerId: user.id,
      },
    });
    expect(workspace.storageQuotaBytes).toBe(150 * 1024 * 1024);

    const oldKey = `workspaces/${workspace.id}/originals/old.png`;
    const freshKey = `workspaces/${workspace.id}/originals/fresh.png`;
    await store.putObject(oldKey, Buffer.from("expired-payload"));
    await store.putObject(freshKey, Buffer.from("fresh-payload"));

    const oldCreatedAt = new Date(ts - 49 * 60 * 60 * 1000);
    const freshCreatedAt = new Date(ts - 2 * 60 * 60 * 1000);

    const oldAsset = await prisma.mediaAsset.create({
      data: {
        workspaceId: workspace.id,
        uploadedById: user.id,
        mediaType: "IMAGE",
        originalName: "old.png",
        mimeType: "image/png",
        format: "png",
        sizeBytes: 15,
        sha256: `old-${ts}`,
        storageKey: oldKey,
        createdAt: oldCreatedAt,
      },
    });

    const freshAsset = await prisma.mediaAsset.create({
      data: {
        workspaceId: workspace.id,
        uploadedById: user.id,
        mediaType: "IMAGE",
        originalName: "fresh.png",
        mimeType: "image/png",
        format: "png",
        sizeBytes: 13,
        sha256: `fresh-${ts}`,
        storageKey: freshKey,
        createdAt: freshCreatedAt,
      },
    });

    const deletedCount = await cleanupExpiredMediaAssets({
      now: new Date(ts),
      maxAgeHours: 48,
    });

    expect(deletedCount).toBeGreaterThanOrEqual(1);
    expect(await prisma.mediaAsset.findUnique({ where: { id: oldAsset.id } })).toBeNull();
    expect(await prisma.mediaAsset.findUnique({ where: { id: freshAsset.id } })).not.toBeNull();
    expect((await store.headObject(oldKey)).exists).toBe(false);
    expect((await store.headObject(freshKey)).exists).toBe(true);
  });
});
