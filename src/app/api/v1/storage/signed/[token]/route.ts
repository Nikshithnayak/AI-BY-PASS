import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import { getStorageProvider } from "@/lib/storage";
import { verifySignedStorageToken } from "@/lib/storage/local";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const payload = verifySignedStorageToken(token, "download");
    const storage = getStorageProvider();
    const buf = await storage.getObjectBuffer(payload.key);
    const safeName = (payload.filename || "media").replace(/["\r\n]/g, "_");

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Content-Length": String(buf.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return apiError(
      403,
      "INVALID_DOWNLOAD_URL",
      err instanceof Error ? err.message : "Signed download link expired or invalid"
    );
  }
}
