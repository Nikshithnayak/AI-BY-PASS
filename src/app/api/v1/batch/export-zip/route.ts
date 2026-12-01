import path from "node:path";
import { PassThrough } from "node:stream";
import archiver from "archiver";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { getStorageProvider } from "@/lib/storage";

const ZipExportSchema = z.object({
  assetIds: z.array(z.string().min(1)).min(1).max(50),
  preferProcessed: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ZipExportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Select at least 1 asset to export");
  }

  const maxZip =
    auth.ctx.user.plan === "PRO" ? 50 : auth.ctx.user.plan === "STARTER" ? 15 : 3;
  if (parsed.data.assetIds.length > maxZip) {
    return apiError(
      402,
      "SUBSCRIPTION_REQUIRED",
      auth.ctx.user.plan === "STARTER"
        ? "Starter accounts can ZIP-export up to 15 files at once. Upgrade to Pro Unlimited (₹249 · ~$2.69/mo) for 50-file ZIP exports."
        : "Free accounts can ZIP-export up to 3 files at once. Upgrade to Starter (₹89 · ~$0.96/mo) or Pro Unlimited (₹249 · ~$2.69/mo)."
    );
  }

  const assets = await prisma.mediaAsset.findMany({
    where: {
      id: { in: parsed.data.assetIds },
      workspaceId: auth.ctx.workspace.id,
    },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
    },
  });

  if (assets.length === 0) {
    return apiError(404, "NOT_FOUND", "No accessible assets selected");
  }

  const storage = getStorageProvider();
  const archive = archiver("zip", { zlib: { level: 5 } });
  const stream = new PassThrough();
  archive.on("error", (err) => stream.destroy(err));
  archive.pipe(stream);

  const usedNames = new Set<string>();
  for (const asset of assets) {
    const latest = parsed.data.preferProcessed ? asset.versions[0] : undefined;
    const key = latest ? latest.storageKey : asset.storageKey;
    const base = path.parse(asset.originalName).name;
    const ext = latest
      ? `.${latest.format === "jpeg" ? "jpg" : latest.format}`
      : path.extname(asset.originalName) || `.${asset.format}`;

    let entryName = latest
      ? `${base}-clean-v${latest.versionNumber}${ext}`
      : `${base}${ext}`;
    let counter = 1;
    while (usedNames.has(entryName)) {
      entryName = `${base}-${counter}${ext}`;
      counter++;
    }
    usedNames.add(entryName);

    const objectStream = await storage.getObjectStream(key);
    archive.append(objectStream, { name: entryName });
  }

  void archive.finalize();

  const webStream = new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
  });

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="ai-content-remover-export.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
