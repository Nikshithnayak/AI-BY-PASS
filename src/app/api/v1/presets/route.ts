import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { SYSTEM_IMAGE_PRESETS, SYSTEM_VIDEO_PRESETS } from "@/lib/presets";

const CreatePresetSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mediaType: z.enum(["IMAGE", "VIDEO"]),
  platformKey: z.string().max(40).optional(),
  config: z.record(z.unknown()),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const customPresets = await prisma.processingPreset.findMany({
    where: { workspaceId: auth.ctx.workspace.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    system: {
      image: SYSTEM_IMAGE_PRESETS,
      video: SYSTEM_VIDEO_PRESETS,
    },
    custom: customPresets.map((p) => ({
      ...p,
      config: JSON.parse(p.configJson),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CreatePresetSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid preset payload");
  }

  const preset = await prisma.processingPreset.create({
    data: {
      workspaceId: auth.ctx.workspace.id,
      name: parsed.data.name,
      mediaType: parsed.data.mediaType,
      platformKey: parsed.data.platformKey ?? null,
      configJson: JSON.stringify(parsed.data.config),
    },
  });

  return NextResponse.json({ preset }, { status: 201 });
}
