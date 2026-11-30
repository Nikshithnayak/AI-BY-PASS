import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import {
  assertSafeStorageKey,
  type SignedUploadTarget,
  type StorageProvider,
  type StoredObjectHead,
} from "./types";

export class S3StorageProvider implements StorageProvider {
  readonly driver = "s3" as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    if (!env.s3Bucket || !env.s3AccessKeyId || !env.s3SecretAccessKey) {
      throw new Error(
        "S3 storage driver selected, but S3_BUCKET, S3_ACCESS_KEY_ID, or S3_SECRET_ACCESS_KEY is missing."
      );
    }
    this.bucket = env.s3Bucket;
    this.client = new S3Client({
      region: env.s3Region,
      endpoint: env.s3Endpoint || undefined,
      forcePathStyle: env.s3ForcePathStyle,
      credentials: {
        accessKeyId: env.s3AccessKeyId,
        secretAccessKey: env.s3SecretAccessKey,
      },
    });
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const safeKey = assertSafeStorageKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
        Body: body,
        ContentType: contentType,
      })
    );
  }

  async uploadFromFilePath(
    key: string,
    filePath: string,
    contentType: string
  ): Promise<void> {
    const safeKey = assertSafeStorageKey(key);
    const stream = fs.createReadStream(filePath);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
        Body: stream,
        ContentType: contentType,
      })
    );
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const safeKey = assertSafeStorageKey(key);
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey })
    );
    if (!res.Body) {
      throw new Error(`Empty response body for key ${safeKey}`);
    }
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async getObjectStream(key: string): Promise<Readable> {
    const safeKey = assertSafeStorageKey(key);
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey })
    );
    if (!res.Body) {
      throw new Error(`Object not found: ${safeKey}`);
    }
    return res.Body as Readable;
  }

  async getObjectRangeStream(
    key: string,
    start: number,
    end: number
  ): Promise<Readable> {
    const safeKey = assertSafeStorageKey(key);
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
        Range: `bytes=${start}-${end}`,
      })
    );
    if (!res.Body) {
      throw new Error(`Object not found: ${safeKey}`);
    }
    return res.Body as Readable;
  }

  async materializeToFile(key: string, destFilePath: string): Promise<void> {
    await fsp.mkdir(path.dirname(destFilePath), { recursive: true });
    const stream = await this.getObjectStream(key);
    await pipeline(stream, fs.createWriteStream(destFilePath));
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = assertSafeStorageKey(key);
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: safeKey })
    );
  }

  async headObject(key: string): Promise<StoredObjectHead> {
    const safeKey = assertSafeStorageKey(key);
    try {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: safeKey })
      );
      return {
        exists: true,
        sizeBytes: Number(head.ContentLength || 0),
        contentType: head.ContentType,
      };
    } catch {
      return { exists: false, sizeBytes: 0 };
    }
  }

  async createSignedUploadUrl(
    key: string,
    contentType: string,
    _maxBytes: number,
    expiresInSeconds = 900
  ): Promise<SignedUploadTarget> {
    const safeKey = assertSafeStorageKey(key);
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: safeKey,
      ContentType: contentType,
    });
    const url = await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds,
    });
    return {
      url,
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  }

  async createSignedDownloadUrl(
    key: string,
    filename: string,
    expiresInSeconds = 300
  ): Promise<string> {
    const safeKey = assertSafeStorageKey(key);
    const safeName = filename.replace(/["\r\n]/g, "_");
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: safeKey,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }
}
