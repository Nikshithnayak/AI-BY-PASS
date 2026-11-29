import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeWebReadableStream } from "node:stream/web";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import { getStorageProvider } from "@/lib/storage";
import { verifySignedStorageToken } from "@/lib/storage/local";

class UploadSizeExceededError extends Error {
  constructor() {
    super("Uploaded file exceeds allowed size limit");
    this.name = "UploadSizeExceededError";
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  let payload: ReturnType<typeof verifySignedStorageToken>;
  try {
    const { token } = await context.params;
    payload = verifySignedStorageToken(token, "upload");
  } catch (err) {
    return apiError(
      403,
      "INVALID_UPLOAD_URL",
      err instanceof Error ? err.message : "Upload signature invalid or expired"
    );
  }

  const contentLen = Number(req.headers.get("content-length") || "0");
  if (
    payload.maxBytes &&
    Number.isFinite(contentLen) &&
    contentLen > payload.maxBytes
  ) {
    return apiError(
      413,
      "FILE_TOO_LARGE",
      "Uploaded file exceeds allowed size limit"
    );
  }

  if (!req.body) {
    return apiError(400, "EMPTY_UPLOAD", "Uploaded file is empty");
  }

  const tempPath = path.join(
    os.tmpdir(),
    `amb-upload-${crypto.randomUUID()}.part`
  );
  let totalBytes = 0;

  try {
    const limiter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        totalBytes += chunk.length;
        if (payload.maxBytes && totalBytes > payload.maxBytes) {
          cb(new UploadSizeExceededError());
          return;
        }
        cb(null, chunk);
      },
    });

    await pipeline(
      Readable.fromWeb(req.body as unknown as NodeWebReadableStream<Uint8Array>),
      limiter,
      fs.createWriteStream(tempPath)
    );

    if (totalBytes === 0) {
      return apiError(400, "EMPTY_UPLOAD", "Uploaded file is empty");
    }

    const storage = getStorageProvider();
    await storage.uploadFromFilePath(
      payload.key,
      tempPath,
      payload.contentType || "application/octet-stream"
    );

    return NextResponse.json({ ok: true, sizeBytes: totalBytes });
  } catch (err) {
    if (err instanceof UploadSizeExceededError) {
      return apiError(413, "FILE_TOO_LARGE", err.message);
    }
    return apiError(
      500,
      "UPLOAD_WRITE_FAILED",
      err instanceof Error ? err.message : "Failed to persist uploaded file"
    );
  } finally {
    await fsp.rm(tempPath, { force: true }).catch(() => {});
  }
}
