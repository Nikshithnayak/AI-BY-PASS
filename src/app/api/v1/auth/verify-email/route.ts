import { NextRequest, NextResponse } from "next/server";
import { hashOpaqueToken } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token")?.trim() || "";
  if (!token) {
    return NextResponse.redirect(`${env.appUrl}/login?error=invalid_verification_token`);
  }

  const tokenHash = hashOpaqueToken(token);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.expiresAt <= new Date()) {
    return NextResponse.redirect(`${env.appUrl}/login?error=expired_verification_token`);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.verificationToken.deleteMany({
      where: { userId: record.userId },
    }),
  ]);

  return NextResponse.redirect(`${env.appUrl}/login?verified=1`);
}
