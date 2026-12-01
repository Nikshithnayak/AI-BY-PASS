import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSessionForUser,
  extractSignupClientSignals,
  setDeviceCookie,
  setSessionCookie,
} from "@/lib/auth/session";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const rate = await checkPersistentRateLimit(`login:${clientIp.trim().slice(0, 64)}`, 20, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMIT_EXCEEDED", "Too many login attempts. Try again shortly.");
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid login input"
    );
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        include: { workspace: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  if (!user || !user.passwordHash) {
    return apiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return apiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }

  const signals = extractSignupClientSignals(req);
  const session = await createSessionForUser(user.id, signals.meta);
  const billing = await getBillingAndQuotaSummary(user.id);

  const rawWorkspace = user.memberships[0]?.workspace ?? null;
  const workspace = rawWorkspace
    ? {
        ...rawWorkspace,
        storageQuotaBytes: Math.min(
          rawWorkspace.storageQuotaBytes,
          env.maxWorkspaceStorageBytes
        ),
      }
    : null;

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    workspace,
    billing,
  });
  setSessionCookie(res, session.rawToken, req);
  setDeviceCookie(res, signals.deviceCookieValue, req);
  return res;
}
