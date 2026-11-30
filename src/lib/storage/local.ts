import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { env } from "@/lib/env";
import {
  assertSafeStorageKey,
  type SignedUploadTarget,
  type StorageProvider,
  type StoredObjectHead,
} from "./types";

interface SignedTokenPayload {
  op: "upload" | "download";
  key: string;
  contentType?: string;
  maxBytes?: number;
  filename?: string;
  exp: number;
}

function signToken(payload: SignedTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.storageSigningSecret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySignedStorageToken(
  token: string,
  expectedOp: "upload" | "download"
): SignedTokenPayload {
  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new Error("Malformed signed storage token");
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", env.storageSigningSecret)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    throw new Error("Invalid signed storage token signature");
  }
  const payload = JSON.parse(
    Buffer.from(encoded, "base64url").toString("utf8")
  ) as SignedTokenPayload;
  if (payload.op !== expectedOp) {
    throw new Error("Token operation mismatch");
  }
  if (!payload.exp || Date.now() > payload.exp) {
    throw new Error("Signed storage URL expired");
  }
  assertSafeStorageKey(payload.key);
  return payload;
}

export class LocalStorageProvider implements StorageProvider {
  readonly driver = "local" as const;

  private resolveSafePath(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    const root = path.resolve(env.localStorageDir);
    const target = path.resolve(root, safeKey);
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error("Storage path escaped root directory");
    }
    return target;
  }

  async putObject(key: string, body: Buffer): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    await fsp.writeFile(filePath, body);
  }

  async uploadFromFilePath(key: string, srcPath: string): Promise<void> {
    const destPath = this.resolveSafePath(key);
    await fsp.mkdir(path.dirname(destPath), { recursive: true });
    await fsp.copyFile(srcPath, destPath);
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(key);
    return fsp.readFile(filePath);
  }

  async getObjectStream(key: string): Promise<Readable> {
    const filePath = this.resolveSafePath(key);
    return fs.createReadStream(filePath);
  }

  async getObjectRangeStream(
    key: string,
    start: number,
    end: number
  ): Promise<Readable> {
    const filePath = this.resolveSafePath(key);
    return fs.createReadStream(filePath, { start, end });
  }

  async materializeToFile(key: string, destFilePath: string): Promise<void> {
    const srcPath = this.resolveSafePath(key);
    await fsp.mkdir(path.dirname(destFilePath), { recursive: true });
    await fsp.copyFile(srcPath, destFilePath);
  }

  async deleteObject(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await fsp.rm(filePath, { force: true });
  }

  async headObject(key: string): Promise<StoredObjectHead> {
    const filePath = this.resolveSafePath(key);
    try {
      const stat = await fsp.stat(filePath);
      return { exists: stat.isFile(), sizeBytes: stat.size };
    } catch {
      return { exists: false, sizeBytes: 0 };
    }
  }

  async createSignedUploadUrl(
    key: string,
    contentType: string,
    maxBytes: number,
    expiresInSeconds = 900
  ): Promise<SignedUploadTarget> {
    const exp = Date.now() + expiresInSeconds * 1000;
    const token = signToken({
      op: "upload",
      key: assertSafeStorageKey(key),
      contentType,
      maxBytes,
      exp,
    });
    return {
      url: `/api/v1/uploads/direct/${token}`,
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
      expiresAt: new Date(exp).toISOString(),
    };
  }

  async createSignedDownloadUrl(
    key: string,
    filename: string,
    expiresInSeconds = 300
  ): Promise<string> {
    const exp = Date.now() + expiresInSeconds * 1000;
    const token = signToken({
      op: "download",
      key: assertSafeStorageKey(key),
      filename,
      exp,
    });
    return `/api/v1/storage/signed/${token}`;
  }
}
