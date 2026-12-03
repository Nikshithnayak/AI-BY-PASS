import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sanitizeNextPath } from "@/lib/auth/safe-next";
import { env } from "@/lib/env";

export async function GET(req: NextRequest) {
  if (!env.googleOAuthEnabled) {
    return NextResponse.redirect(`${env.appUrl}/login?error=google_not_configured`);
  }

  const safeNext = sanitizeNextPath(req.nextUrl.searchParams.get("next"));
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = Buffer.from(
    JSON.stringify({ nonce, next: safeNext, exp: Date.now() + 10 * 60 * 1000 }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.authSecret)
    .update(payload)
    .digest("base64url");
  const state = `${payload}.${sig}`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", env.googleClientId);
  authUrl.searchParams.set("redirect_uri", env.googleRedirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl.toString());
}
