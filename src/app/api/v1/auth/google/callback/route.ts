import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sanitizeNextPath } from "@/lib/auth/safe-next";
import {
  createSessionForUser,
  extractSignupClientSignals,
  hasExistingAccountForClient,
  setDeviceCookie,
  setSessionCookie,
} from "@/lib/auth/session";
import { isUnlimitedAdminEmail } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

function verifyState(state: string): { next: string } | null {
  const parts = state.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", env.authSecret)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    const next = sanitizeNextPath(typeof parsed.next === "string" ? parsed.next : "/");
    return { next };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!env.googleOAuthEnabled) {
    return NextResponse.redirect(`${env.appUrl}/login?error=google_not_configured`);
  }

  const code = req.nextUrl.searchParams.get("code") || "";
  const state = req.nextUrl.searchParams.get("state") || "";
  const verifiedState = verifyState(state);
  if (!code || !verifiedState) {
    return NextResponse.redirect(`${env.appUrl}/login?error=invalid_oauth_state`);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: env.googleRedirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${env.appUrl}/login?error=oauth_token_exchange_failed`);
  }

  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) {
    return NextResponse.redirect(`${env.appUrl}/login?error=missing_access_token`);
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileRes.ok) {
    return NextResponse.redirect(`${env.appUrl}/login?error=oauth_profile_failed`);
  }

  const profile = (await profileRes.json()) as {
    id?: string;
    email?: string;
    name?: string;
    picture?: string;
    verified_email?: boolean;
  };
  if (!profile.id || !profile.email) {
    return NextResponse.redirect(`${env.appUrl}/login?error=oauth_email_missing`);
  }

  const normalizedEmail = profile.email.toLowerCase();
  const displayName = profile.name?.trim() || normalizedEmail.split("@")[0] || "Creator";

  const isAdmin = isUnlimitedAdminEmail(normalizedEmail);
  const signals = extractSignupClientSignals(req);

  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId: profile.id }, { email: normalizedEmail }] },
  });

  if (!user) {
    if (!isAdmin && (await hasExistingAccountForClient(signals))) {
      return NextResponse.redirect(`${env.appUrl}/login?error=account_limit_reached`);
    }

    const slugSuffix = Math.random().toString(36).slice(2, 8);
    user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: displayName,
          googleId: profile.id,
          avatarUrl: profile.picture || null,
          emailVerifiedAt: profile.verified_email ? new Date() : null,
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
      await tx.workspace.create({
        data: {
          name: `${displayName}'s Studio`,
          slug: `studio-${u.id.slice(-6)}-${slugSuffix}`,
          ownerId: u.id,
          storageQuotaBytes: isAdmin
            ? env.adminWorkspaceStorageBytes
            : env.freeWorkspaceStorageBytes,
          members: {
            create: { userId: u.id, role: "OWNER" },
          },
        },
      });
      return u;
    });
  } else if (!user.googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: profile.id,
        avatarUrl: profile.picture || user.avatarUrl,
        emailVerifiedAt: user.emailVerifiedAt || (profile.verified_email ? new Date() : null),
      },
    });
  }

  const session = await createSessionForUser(user.id, signals.meta);
  const res = NextResponse.redirect(`${env.appUrl}${verifiedState.next}`);
  setSessionCookie(res, session.rawToken, req);
  setDeviceCookie(res, signals.deviceCookieValue, req);
  return res;
}
