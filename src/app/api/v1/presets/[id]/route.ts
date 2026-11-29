import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const preset = await prisma.processingPreset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!preset) {
    return apiError(404, "NOT_FOUND", "Preset not found");
  }

  await prisma.processingPreset.delete({ where: { id: preset.id } });
  return NextResponse.json({ ok: true });
}
