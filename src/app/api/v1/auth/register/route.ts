import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import { hashPassword } from "@/lib/auth/password";
import {
  createSessionForUser,
  extractRequestClientMeta,
  setSessionCookie,
} from "@/lib/auth/session";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(req: NextRequest) {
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

  // Note: Intentionally no IP address or device fingerprint limit on account creation.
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
        role: "USER",
        settings: {
          create: {
            defaultStripMetadata: true,
            preserveColorProfile: true,
            retentionDays: 90,
            theme: "light",
          },
        },
        subscription: {
          create: {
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

  const meta = extractRequestClientMeta(req);
  const session = await createSessionForUser(created.user.id, meta);
  const billing = await getBillingAndQuotaSummary(created.user.id);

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
      },
      billing,
    },
    { status: 201 }
  );
  setSessionCookie(res, session.rawToken, req);
  return res;
}
