const DUMMY_ORIGIN = "https://aicontentremover.local";

/**
 * Validates post-authentication redirect paths so open redirects such as
 * `//evil.com`, `/\evil.com`, or full external URLs always fall back safely.
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/"
): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (/^\/[/\\]/.test(trimmed) || /[\r\n\t\0\\]/.test(trimmed)) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, DUMMY_ORIGIN);
    if (parsed.origin !== DUMMY_ORIGIN) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
