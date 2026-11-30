import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/api-guard";
import { maybeRunArchiveCleanup } from "@/lib/archive-cleanup";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  await maybeRunArchiveCleanup();

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const mediaType = searchParams.get("mediaType")?.toUpperCase();
  const sort = searchParams.get("sort") || "newest";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "24") || 24));

  const allowedTypes = new Set(["IMAGE", "VIDEO", "DOCUMENT", "AUDIO"]);
  const where = {
    workspaceId: auth.ctx.workspace.id,
    ...(mediaType && allowedTypes.has(mediaType) ? { mediaType } : {}),
    ...(q
      ? {
          originalName: {
            contains: q,
          },
        }
      : {}),
  };

  const orderBy =
    sort === "oldest"
      ? ({ createdAt: "asc" } as const)
      : sort === "size_desc"
        ? ({ sizeBytes: "desc" } as const)
        : sort === "name_asc"
          ? ({ originalName: "asc" } as const)
          : ({ createdAt: "desc" } as const);

  const [total, items] = await Promise.all([
    prisma.mediaAsset.count({ where }),
    prisma.mediaAsset.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 5,
        },
        provenanceRecords: {
          orderBy: { checkedAt: "desc" },
          take: 1,
        },
        metadataReports: {
          where: { phase: "BEFORE", versionId: null },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            riskLevel: true,
            summaryJson: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
