import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import {
  getActivePlanTier,
  isUnlimitedAdminEmail,
  type PlanTier,
} from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { generateOpaqueToken, hashOpaqueToken } from "./password";

export const SESSION_COOKIE_NAME = "amb_session";
export const DEVICE_COOKIE_NAME = "amb_device_id";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const DEVICE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    emailVerifiedAt: Date | null;
    googleId: string | null;
    plan: PlanTier;
    isPaid: boolean;
    isPro: boolean;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    storageQuotaBytes: number;
    role: string;
  };
}

function shouldUseSecureCookie(req?: NextRequest): boolean {
  if (req) {
    const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol;
    if (proto.startsWith("https")) return true;
    const host = req.headers.get("host") || "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  }
  return env.appUrl.startsWith("https://");
}

export function setSessionCookie(
  res: NextResponse,
  rawToken: string,
  req?: NextRequest
): void {
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: shouldUseSecureCookie(req),
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: shouldUseSecureCookie(req),
  });
}

export function extractRequestClientMeta(req: NextRequest): {
  userAgent?: string;
  ipAddress?: string;
} {
  const userAgent = req.headers.get("user-agent")?.slice(0, 300) || undefined;
  const cfIp = req.headers.get("cf-connecting-ip");
  const forwarded = req.headers.get("x-forwarded-for");
  const rawIp =
    cfIp ||
    (forwarded ? forwarded.split(",")[0] : req.headers.get("x-real-ip"));
  const ipAddress = rawIp
    ?.trim()
    .replace(/^::ffff:/i, "")
    .slice(0, 80);
  return { userAgent, ipAddress };
}

function hashClientSignal(namespace: string, raw: string): string {
  return crypto
    .createHmac("sha256", env.authSecret)
    .update(`${namespace}:${raw}`)
    .digest("hex");
}

export interface SignupClientSignals {
  ipHash: string | null;
  deviceHash: string;
  deviceCookieValue: string;
  meta: { userAgent?: string; ipAddress?: string };
}

export function extractSignupClientSignals(
  req: NextRequest
): SignupClientSignals {
  const meta = extractRequestClientMeta(req);
  const existingDeviceId = req.cookies
    .get(DEVICE_COOKIE_NAME)
    ?.value?.trim();
  const deviceCookieValue = existingDeviceId || generateOpaqueToken();

  const normalizedIp = meta.ipAddress?.trim().toLowerCase() || "";
  const ipHash = normalizedIp
    ? hashClientSignal("ip", normalizedIp)
    : existingDeviceId
      ? null
      : hashClientSignal("ip-fallback", meta.userAgent || "unknown");

  const deviceHash = hashClientSignal("dev", deviceCookieValue);

  return {
    ipHash,
    deviceHash,
    deviceCookieValue,
    meta,
  };
}

export async function hasExistingAccountForClient(
  signals: Pick<SignupClientSignals, "ipHash" | "deviceHash">
): Promise<boolean> {
  const conditions: Array<
    { signupIpHash: string } | { signupDeviceHash: string }
  > = [{ signupDeviceHash: signals.deviceHash }];
  if (signals.ipHash) {
    conditions.push({ signupIpHash: signals.ipHash });
  }
  const existing = await prisma.user.findFirst({
    where: { OR: conditions },
    select: { id: true },
  });
  return Boolean(existing);
}

export function setDeviceCookie(
  res: NextResponse,
  deviceId: string,
  req?: NextRequest
): void {
  res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
    secure: shouldUseSecureCookie(req),
  });
}

export async function createSessionForUser(
  userId: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<{ sessionId: string; rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
      expiresAt,
    },
  });

  return { sessionId: session.id, rawToken, expiresAt };
}

export async function deleteSessionByRawToken(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashOpaqueToken(rawToken);
  await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => { });
}

export async function provisionPersonalWorkspace(
  userId: string,
  displayName: string
) {
  const cleanName = displayName.trim() || "Creator";
  const slug = `studio-${userId.slice(-8)}-${crypto.randomBytes(3).toString("hex")}`;
  return prisma.workspace.create({
    data: {
      name: `${cleanName}'s Studio`,
      slug,
      ownerId: userId,
      storageQuotaBytes: env.maxWorkspaceStorageBytes,
      members: {
        create: {
          userId,
          role: "OWNER",
        },
      },
    },
  });
}

export async function getOptionalAuthContext(): Promise<AuthContext | null> {
  let rawToken = "";
  try {
    const cookieStore = await cookies();
    rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim() || "";
  } catch {
    return null;
  }
  if (!rawToken) return null;

  const tokenHash = hashOpaqueToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          memberships: {
            include: { workspace: true },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
          ownedWorkspaces: {
            orderBy: { createdAt: "asc" },
            take: 1,
          },
          subscription: {
            select: {
              plan: true,
              status: true,
              currentPeriodEnd: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => { });
    return null;
  }

  let membership = session.user.memberships[0];
  let workspace = membership?.workspace ?? session.user.ownedWorkspaces[0];

  if (!workspace) {
    workspace = await provisionPersonalWorkspace(session.user.id, session.user.name);
  }

  const isAdminUnlimited = isUnlimitedAdminEmail(session.user.email);
  const plan: PlanTier = isAdminUnlimited
    ? "PRO"
    : getActivePlanTier(session.user.subscription ?? null);
  const isPaid = plan !== "FREE";
  const isPro = plan === "PRO" || plan === "STARTER";
  const targetQuota = isAdminUnlimited
    ? env.adminWorkspaceStorageBytes
    : plan === "PRO"
      ? env.proWorkspaceStorageBytes
      : plan === "STARTER"
        ? env.starterWorkspaceStorageBytes
        : env.freeWorkspaceStorageBytes;

  if (workspace.storageQuotaBytes !== targetQuota) {
    void prisma.workspace
      .updateMany({
        where: { id: workspace.id },
        data: { storageQuotaBytes: targetQuota },
      })
      .catch(() => { });
  }

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      avatarUrl: session.user.avatarUrl,
      emailVerifiedAt: session.user.emailVerifiedAt,
      googleId: session.user.googleId,
      plan,
      isPaid,
      isPro,
    },
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      storageQuotaBytes: targetQuota,
      role: membership?.role || "OWNER",
    },
  };
}

export async function getAuthContext(): Promise<AuthContext | null> {
  return getOptionalAuthContext();
}

export function clearCachedStudioContext() {
  // Sessions are resolved live from PostgreSQL/SQLite; kept as a safe hook.
}
