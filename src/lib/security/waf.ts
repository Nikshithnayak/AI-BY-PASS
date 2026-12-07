export interface WafDecision {
  blocked: boolean;
  rule?: string;
}

const PATH_TRAVERSAL_RE = /(?:^|\/)\.\.(?:\/|\\)|%2e%2e|%00|\0/i;
const SCANNER_PROBE_RE =
  /^\/(?:\.env|\.git|\.htaccess|\.htpasswd|wp-login\.php|wp-admin|phpmyadmin|pma|cgi-bin|etc\/passwd|actuator|admin\/config)/i;
const SQLI_RE =
  /(?:\bunion\b\s+(?:\ball\b\s+)?\bselect\b|\bselect\b.+?\bfrom\b\s+information_schema|\bsleep\s*\(\s*\d+|\bbenchmark\s*\(|['"]\s*(?:or|and)\s+['"]?\d+['"]?\s*=\s*['"]?\d+|;\s*(?:drop|truncate|alter|delete)\s+(?:table|database)\b)/i;
const XSS_RE =
  /(?:<\s*script\b|javascript\s*:|on(?:error|load|click|mouseover|focus)\s*=|<\s*iframe\b|<\s*svg\b[^>]*on\w+=)/i;

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * SafeLine / OWASP-style HTTP request inspection for path traversal,
 * scanner probing, SQL injection, and reflected XSS patterns.
 */
export function inspectWafTarget(pathname: string, search: string): WafDecision {
  const decodedPath = safeDecode(pathname);
  const decodedSearch = safeDecode(search);
  const combined = `${decodedPath} ${decodedSearch}`;

  if (SCANNER_PROBE_RE.test(decodedPath)) {
    return { blocked: true, rule: "SCANNER_PROBE" };
  }
  if (PATH_TRAVERSAL_RE.test(pathname) || PATH_TRAVERSAL_RE.test(combined)) {
    return { blocked: true, rule: "PATH_TRAVERSAL" };
  }
  if (SQLI_RE.test(decodedSearch) || SQLI_RE.test(decodedPath)) {
    return { blocked: true, rule: "SQL_INJECTION" };
  }
  if (XSS_RE.test(decodedSearch) || XSS_RE.test(decodedPath)) {
    return { blocked: true, rule: "XSS_PAYLOAD" };
  }
  return { blocked: false };
}

function isAllowedOriginOrRefererHost(
  urlStr: string,
  hostHeader: string | null
): boolean {
  try {
    const originHost = new URL(urlStr).host.toLowerCase();
    const expectedHost = (hostHeader || "").toLowerCase();
    if (expectedHost && originHost === expectedHost) {
      return true;
    }
    const allowedDomains = new Set([
      "www.aicontentremover.in",
      "aicontentremover.in",
    ]);
    return allowedDomains.has(originHost) || originHost.endsWith(".up.railway.app");
  } catch {
    return false;
  }
}

export function isValidCsrfOrigin(input: {
  method: string;
  pathname: string;
  originHeader: string | null;
  hostHeader: string | null;
  refererHeader?: string | null;
  secFetchSite?: string | null;
}): boolean {
  if (!input.pathname.startsWith("/api/")) return true;
  if (input.pathname.startsWith("/api/v1/billing/webhooks/")) return true;
  if (
    input.method === "GET" ||
    input.method === "HEAD" ||
    input.method === "OPTIONS"
  ) {
    return true;
  }
  if (input.secFetchSite?.trim().toLowerCase() === "cross-site") {
    return false;
  }
  if (input.originHeader) {
    return isAllowedOriginOrRefererHost(input.originHeader, input.hostHeader);
  }
  if (input.refererHeader) {
    return isAllowedOriginOrRefererHost(input.refererHeader, input.hostHeader);
  }
  return true;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkSlidingRateLimit(
  key: string,
  maxRequests: number,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export const OWASP_SECURITY_HEADERS: ReadonlyArray<[string, string]> = [
  ["X-Frame-Options", "DENY"],
  ["X-Content-Type-Options", "nosniff"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["X-DNS-Prefetch-Control", "off"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()"],
  [
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV === "production" ? "" : "'unsafe-eval' "}https://js.stripe.com https://*.stripe.com https://*.link.com https://static.cloudflareinsights.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "media-src 'self' blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://www.aicontentremover.in https://aicontentremover.in https://*.up.railway.app https://api.stripe.com https://*.stripe.com https://*.link.com https://cloudflareinsights.com",
      "frame-src 'self' https://checkout.stripe.com https://js.stripe.com https://*.stripe.com https://*.link.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  ],
];
