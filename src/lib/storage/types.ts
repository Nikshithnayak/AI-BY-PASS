import type { Readable } from "node:stream";

export interface StoredObjectHead {
  exists: boolean;
  sizeBytes: number;
  contentType?: string;
}

export interface SignedUploadTarget {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

export interface StorageProvider {
  readonly driver: "local" | "s3";
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  uploadFromFilePath(key: string, filePath: string, contentType: string): Promise<void>;
  getObjectBuffer(key: string): Promise<Buffer>;
  getObjectStream(key: string): Promise<Readable>;
  getObjectRangeStream(key: string, start: number, end: number): Promise<Readable>;
  materializeToFile(key: string, destFilePath: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
  headObject(key: string): Promise<StoredObjectHead>;
  createSignedUploadUrl(
    key: string,
    contentType: string,
    maxBytes: number,
    expiresInSeconds?: number
  ): Promise<SignedUploadTarget>;
  createSignedDownloadUrl(
    key: string,
    filename: string,
    expiresInSeconds?: number
  ): Promise<string>;
}

export function assertSafeStorageKey(key: string): string {
  const normalized = key.replace(/\\/g, "/").trim();
  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized.includes("..") ||
    normalized.includes("\0") ||
    /^[a-zA-Z]:/.test(normalized)
  ) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return normalized;
}
