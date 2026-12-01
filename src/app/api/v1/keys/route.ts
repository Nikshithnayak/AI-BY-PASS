import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/auth/password";
import { requirePaidFeature } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

const CreateKeySchema = z.object({
  name: z.string().trim().min(2).max(60),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const keys = await prisma.apiKey.findMany({
    where: { userId: auth.ctx.user.id, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    keys,
    eligible: auth.ctx.user.isPaid,
    plan: auth.ctx.user.plan,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const gate = await requirePaidFeature(auth.ctx.user.id, "Developer REST API Keys");
  if (!gate.allowed) return gate.response;

  const existingCount = await prisma.apiKey.count({
    where: { userId: auth.ctx.user.id, revokedAt: null },
  });
  if (existingCount >= 5) {
    return apiError(400, "KEY_LIMIT_REACHED", "You can have up to 5 active API keys.");
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateKeySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Provide a key label (2-60 characters).");
  }

  const rawSecret = `acr_live_${generateOpaqueToken(24)}`;
  const keyPrefix = rawSecret.slice(0, 16);
  const keyHash = hashOpaqueToken(rawSecret);

  const created = await prisma.apiKey.create({
    data: {
      userId: auth.ctx.user.id,
      name: parsed.data.name,
      keyPrefix,
      keyHash,
    },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ key: created, secret: rawSecret }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id")?.trim() || "";
  if (!id) {
    return apiError(400, "VALIDATION_ERROR", "Missing key id.");
  }

  const updated = await prisma.apiKey.updateMany({
    where: { id, userId: auth.ctx.user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count === 0) {
    return apiError(404, "NOT_FOUND", "API key not found.");
  }

  return NextResponse.json({ revoked: true });
}
