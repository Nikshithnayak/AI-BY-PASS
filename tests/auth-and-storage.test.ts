import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { LocalStorageProvider, verifySignedStorageToken } from "@/lib/storage/local";

describe("Auth hashing & private local storage", () => {
  const prevStorageDir = process.env.LOCAL_STORAGE_DIR;
  let tmpRoot = "";

  afterAll(async () => {
    process.env.LOCAL_STORAGE_DIR = prevStorageDir;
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
});
