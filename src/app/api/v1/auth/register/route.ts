import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import { hashPassword } from "@/lib/auth/password";
import {
  createSessionForUser,
  extractSignupClientSignals,
  hasExistingAccountForClient,
  setDeviceCookie,
  setSessionCookie,
} from "@/lib/auth/session";
import { getBillingAndQuotaSummary, isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { issueEmailVerification } from "@/lib/email/mailer";
import { env } from "@/lib/env";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const rate = await checkPersistentRateLimit(`register:${clientIp.trim().slice(0, 64)}`, 12, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMIT_EXCEEDED", "Too many registration attempts. Try again shortly.");
  }

  const body = await req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid registration details",
      parsed.error.flatten()
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existing) {
    return apiError(
      409,
      "EMAIL_TAKEN",
      "An account with this email already exists. Try signing in or using another email."
    );
  }

  const isAdmin = isUnlimitedAdminEmail(normalizedEmail);
  const signals = extractSignupClientSignals(req);
  if (!isAdmin && (await hasExistingAccountForClient(signals))) {
    return apiError(
      403,
      "ACCOUNT_LIMIT_REACHED",
      "Only one account per device or IP address is allowed. Please sign in to your existing account."
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const slugSuffix = Math.random().toString(36).slice(2, 8);
  const safeBaseSlug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 24) || "studio";

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        name: parsed.data.name,
        passwordHash,
        role: isAdmin ? "ADMIN" : "USER",
        signupIpHash: signals.ipHash,
        signupDeviceHash: signals.deviceHash,
        settings: {
          create: {
            defaultStripMetadata: true,
            preserveColorProfile: true,
            retentionDays: isAdmin ? 365 : 2,
            theme: "light",
          },
        },
        subscription: {
          create: isAdmin
            ? {
                plan: "PRO",
                status: "ACTIVE",
                provider: "admin-unlimited",
                amountUsdCents: 0,
              }
            : {
                plan: "FREE",
                status: "INACTIVE",
                amountUsdCents: 100,
              },
        },
      },
    });

    const workspace = await tx.workspace.create({
      data: {
        name: `${parsed.data.name}'s Studio`,
        slug: `${safeBaseSlug}-${user.id.slice(-6)}-${slugSuffix}`,
        ownerId: user.id,
        storageQuotaBytes: isAdmin
          ? env.adminWorkspaceStorageBytes
          : env.freeWorkspaceStorageBytes,
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },
    });

    return { user, workspace };
  });

  const session = await createSessionForUser(created.user.id, signals.meta);
  const billing = await getBillingAndQuotaSummary(created.user.id);

  void issueEmailVerification({
    userId: created.user.id,
    email: created.user.email,
    name: created.user.name,
    baseUrl: req.nextUrl.origin,
  }).catch(() => {});

  const res = NextResponse.json(
    {
      user: {
        id: created.user.id,
        email: created.user.email,
        name: created.user.name,
      },
      workspace: {
        id: created.workspace.id,
        name: created.workspace.name,
        slug: created.workspace.slug,
        storageQuotaBytes: created.workspace.storageQuotaBytes,
      },
      billing,
    },
    { status: 201 }
  );
  setSessionCookie(res, session.rawToken, req);
  setDeviceCookie(res, signals.deviceCookieValue, req);
  return res;
}
