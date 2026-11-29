import crypto from "node:crypto";
import path from "node:path";
import { env } from "@/lib/env";
import { LocalStorageProvider } from "./local";
import { S3StorageProvider } from "./s3";
import type { StorageProvider } from "./types";

let cachedProvider: StorageProvider | null = null;
let cachedDriver: string | null = null;

export function getStorageProvider(): StorageProvider {
  const driver = env.storageDriver;
  if (cachedProvider && cachedDriver === driver) {
    return cachedProvider;
  }
  cachedProvider =
    driver === "s3" ? new S3StorageProvider() : new LocalStorageProvider();
  cachedDriver = driver;
  return cachedProvider;
}

export function sanitizeExtension(filename: string, fallbackExt: string): string {
  const ext = path.extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (ext && ext.length <= 10) {
    return ext;
  }
  return fallbackExt.startsWith(".") ? fallbackExt : `.${fallbackExt}`;
}

export function buildStorageKey(
  workspaceId: string,
  assetId: string,
  category: "originals" | "versions" | "thumbnails",
  ext: string
): string {
  const safeWs = workspaceId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeAsset = assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanExt = ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const rand = crypto.randomBytes(8).toString("hex");
  return `workspaces/${safeWs}/${category}/${safeAsset}/${rand}${cleanExt}`;
}

export * from "./types";
