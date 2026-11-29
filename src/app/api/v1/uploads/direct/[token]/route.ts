import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import { getStorageProvider } from "@/lib/storage";
import { verifySignedStorageToken } from "@/lib/storage/local";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const payload = verifySignedStorageToken(token, "upload");

    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0) {
      return apiError(400, "EMPTY_UPLOAD", "Uploaded file is empty");
    }
    if (payload.maxBytes && buf.length > payload.maxBytes) {
      return apiError(413, "FILE_TOO_LARGE", "Uploaded file exceeds allowed size limit");
    }

    const storage = getStorageProvider();
    await storage.putObject(
      payload.key,
      buf,
      payload.contentType || "application/octet-stream"
    );

    return NextResponse.json({ ok: true, sizeBytes: buf.length });
  } catch (err) {
    return apiError(
      403,
      "INVALID_UPLOAD_URL",
      err instanceof Error ? err.message : "Upload signature invalid or expired"
    );
  }
}
