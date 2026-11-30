import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { issueEmailVerification } from "@/lib/email/mailer";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  if (auth.ctx.user.emailVerifiedAt) {
    return NextResponse.json({ ok: true, alreadyVerified: true });
  }

  const recent = await prisma.verificationToken.findFirst({
    where: { userId: auth.ctx.user.id },
    orderBy: { createdAt: "desc" },
  });
  if (recent && Date.now() - recent.createdAt.getTime() < 60_000) {
    return apiError(429, "RATE_LIMIT_EXCEEDED", "Please wait 60 seconds before requesting another email.");
  }

  await issueEmailVerification({
    userId: auth.ctx.user.id,
    email: auth.ctx.user.email,
    name: auth.ctx.user.name,
    baseUrl: req.nextUrl.origin,
  });

  return NextResponse.json({ ok: true });
}
