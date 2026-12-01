import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { issuePasswordReset } from "@/lib/email/mailer";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";

const ForgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const rate = await checkPersistentRateLimit(`forgot:${clientIp.trim().slice(0, 64)}`, 8, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMIT_EXCEEDED", "Too many reset requests. Please wait a minute.");
  }

  const body = await req.json().catch(() => null);
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid email");
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true },
  });

  if (user) {
    await issuePasswordReset({
      userId: user.id,
      email: user.email,
      name: user.name,
      baseUrl: req.nextUrl.origin,
    }).catch(() => {});
  }

  return NextResponse.json({
    ok: true,
    message: "If an account exists for that email, a password reset link has been sent.",
  });
}
