import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/auth/api-guard";
import {
  createSessionForUser,
  extractSignupClientSignals,
  getOptionalAuthContext,
  setDeviceCookie,
  setSessionCookie,
} from "@/lib/auth/session";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  const existing = await getOptionalAuthContext();
  if (existing) {
    const billing = await getBillingAndQuotaSummary(existing.user.id);
    return NextResponse.json({
      authenticated: true,
      isGuest: existing.user.isGuest,
      user: existing.user,
      workspace: existing.workspace,
      billing,
    });
  }

  const signals = extractSignupClientSignals(req);
  const ipKey = signals.ipHash || signals.deviceHash;
  const rate = await checkPersistentRateLimit(`guest:${ipKey}`, 4, 24 * 60 * 60 * 1000);
  if (!rate.allowed) {
    return apiError(
      429,
      "GUEST_TRIAL_LIMIT",
      "Guest trial limit reached for this network. Create a free account or sign in to continue."
    );
  }

  const token = crypto.randomBytes(6).toString("hex");
  const guestEmail = `guest-${Date.now()}-${token}@guest.aicontentremover.in`;

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: guestEmail,
        name: "Guest Trial",
        isGuest: true,
        role: "USER",
        signupIpHash: signals.ipHash,
        signupDeviceHash: signals.deviceHash,
        settings: {
          create: {
            defaultStripMetadata: true,
            preserveColorProfile: true,
            retentionDays: 1,
            theme: "light",
          },
        },
        subscription: {
          create: {
            plan: "FREE",
            status: "INACTIVE",
            amountUsdCents: 96,
          },
        },
      },
    });

    const workspace = await tx.workspace.create({
      data: {
        name: "Guest Trial Studio",
        slug: `guest-${token}-${user.id.slice(-6)}`,
        ownerId: user.id,
        storageQuotaBytes: env.freeWorkspaceStorageBytes,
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
  const res = NextResponse.json(
    {
      authenticated: true,
      isGuest: true,
      user: {
        id: created.user.id,
        email: created.user.email,
        name: created.user.name,
        isGuest: true,
      },
      workspace: created.workspace,
      billing,
    },
    { status: 201 }
  );

  setSessionCookie(res, session.rawToken, req);
  setDeviceCookie(res, signals.deviceCookieValue, req);
  return res;
}
