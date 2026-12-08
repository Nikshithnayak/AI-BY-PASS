import { NextRequest, NextResponse } from "next/server";
import {
  checkSlidingRateLimit,
  inspectWafTarget,
  isValidCsrfOrigin,
  OWASP_SECURITY_HEADERS,
} from "@/lib/security/waf";

function applySecurityHeaders(res: NextResponse, isHttps: boolean): NextResponse {
  for (const [k, v] of OWASP_SECURITY_HEADERS) {
    res.headers.set(k, v);
  }
  if (isHttps) {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }
  return res;
}

function getClientIpKey(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip");
  const xff = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  return (
    cf ||
    (xff ? xff.split(",")[0] : realIp) ||
    "local"
  )
    .trim()
    .slice(0, 64);
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol;
  const isHttps = proto.startsWith("https");

  // 1. SafeLine-style WAF request signature check
  const waf = inspectWafTarget(pathname, search);
  if (waf.blocked) {
    const blocked = NextResponse.json(
      {
        error: {
          code: "WAF_BLOCKED",
          rule: waf.rule,
          message: "Request blocked by security firewall.",
        },
      },
      { status: 403 }
    );
    return applySecurityHeaders(blocked, isHttps);
  }

  // 2. CSRF cross-origin guard on mutating API calls
  const hostHeader = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (
    !isValidCsrfOrigin({
      method: req.method,
      pathname,
      originHeader: req.headers.get("origin"),
      hostHeader,
      refererHeader: req.headers.get("referer"),
      secFetchSite: req.headers.get("sec-fetch-site"),
    })
  ) {
    const forbidden = NextResponse.json(
      {
        error: {
          code: "CSRF_ORIGIN_MISMATCH",
          message: "Cross-origin state mutation blocked.",
        },
      },
      { status: 403 }
    );
    return applySecurityHeaders(forbidden, isHttps);
  }

  // 3. Per-IP sliding-window rate limits for Auth & API endpoints
  if (pathname.startsWith("/api/")) {
    const ip = getClientIpKey(req);
    const isAuthMutation =
      pathname === "/api/v1/auth/login" || pathname === "/api/v1/auth/register";
    const limit = isAuthMutation ? 30 : 240;
    const scope = isAuthMutation ? `auth:${ip}` : `api:${ip}`;
    const rate = checkSlidingRateLimit(scope, limit, 60_000);
    if (!rate.allowed) {
      const throttled = NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many requests. Please wait a moment and try again.",
          },
        },
        { status: 429 }
      );
      throttled.headers.set("Retry-After", String(rate.retryAfterSeconds));
      return applySecurityHeaders(throttled, isHttps);
    }
  }

  const res = NextResponse.next();
  if (
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/settings") &&
    !pathname.startsWith("/library") &&
    !pathname.startsWith("/admin")
  ) {
    res.headers.set("Content-Signal", "search=yes, ai-input=yes, ai-train=no");
  }
  return applySecurityHeaders(res, isHttps);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|favicon-48x48\\.png|favicon-96x96\\.png|apple-touch-icon\\.png|icon-192x192\\.png|icon-512x512\\.png|logo-nav\\.webp|logo\\.png|logo\\.jpg|manifest\\.webmanifest).*)",
  ],
};
