"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { sanitizeNextPath } from "@/lib/auth/safe-next";

function QueryErrorBanner({
  onNextPath,
  onStatus,
}: {
  onNextPath: (next: string) => void;
  onStatus: (error: string | null, verified: boolean) => void;
}) {
  const searchParams = useSearchParams();
  const nextParam = sanitizeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error");
  const verifiedOk = searchParams.get("verified") === "1";

  useEffect(() => {
    onNextPath(nextParam);
    const errMsg =
      oauthError === "account_limit_reached"
        ? "Only one account per device or IP address is allowed. Please sign in to your existing account."
        : oauthError === "invalid_verification_token" || oauthError === "expired_verification_token"
          ? "Email verification link is invalid or expired. Sign in to resend a fresh link."
          : oauthError === "google_not_configured"
            ? "Google One-Click Login is not configured yet (set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET). Sign in with email below."
            : oauthError
              ? "Google sign-in could not be completed. Use email/password below."
              : null;
    onStatus(errMsg, verifiedOk);
  }, [nextParam, oauthError, verifiedOk, onNextPath, onStatus]);

  return null;
}

function LoginForm() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/");
  const [verifiedOk, setVerifiedOk] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStatus = useCallback((err: string | null, verified: boolean) => {
    setVerifiedOk(verified);
    if (err) setError(err);
  }, []);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.googleOAuthConfigured) setGoogleEnabled(true);
      })
      .catch(() => {});
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Invalid email or password.");
        return;
      }
      window.dispatchEvent(new Event("acr:refresh-bar"));
      router.push(sanitizeNextPath(nextPath));
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="studio-dot-backdrop flex flex-1 items-center justify-center p-4 sm:p-6">
      <Suspense fallback={null}>
        <QueryErrorBanner onNextPath={setNextPath} onStatus={handleStatus} />
      </Suspense>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <img
            src="/logo-nav.webp?v=3"
            alt="AI Content Remover brand mark"
            width={58}
            height={40}
            className="h-10 w-[58px] shrink-0 rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 shadow-xs"
          />
          <div>
            <h1 className="font-display text-base font-bold tracking-tight text-slate-900">
              Sign in to AI Content Remover
            </h1>
            <p className="text-xs text-slate-500">
              Access your workspace, daily free quota, or Pro subscription.
            </p>
          </div>
        </div>

        {verifiedOk ? (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            Email verified. You can sign in below.
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {googleEnabled ? (
          <div className="mb-4">
            <a
              href={`/api/v1/auth/google?next=${encodeURIComponent(nextPath)}`}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              Continue with Google
            </a>
            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                or email
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-4 text-xs">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block font-semibold text-slate-700"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block font-semibold text-slate-700"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                rel="nofollow"
                className="text-[11px] font-medium text-[#2563EB] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>{busy ? "Signing in..." : "Sign In"}</span>
            {!busy ? <ArrowRight className="h-3.5 w-3.5" /> : null}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
          Don&apos;t have an account yet?{" "}
          <Link
            href={nextPath && nextPath !== "/" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
            rel="nofollow"
            className="font-semibold text-[#2563EB] hover:underline"
          >
            Create free account
          </Link>
          <p className="mt-3 text-left text-[11px] leading-relaxed text-slate-500">
            Workspace sessions stay encrypted via HTTP-only cookies. Free accounts retain uploaded
            media for up to 48 hours within a 50 MB workspace quota, while Starter (\$0.96/mo, 150 MB)
            and Pro Unlimited (\$2.69/mo, 250 MB) extend archive retention to 30 days.
          </p>
          <div className="mt-2 flex items-center justify-center gap-3 text-[11px] text-slate-400">
            <Link href="/privacy-policy" className="hover:text-slate-700 hover:underline">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-slate-700 hover:underline">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />
      <LoginForm />
    </div>
  );
}
