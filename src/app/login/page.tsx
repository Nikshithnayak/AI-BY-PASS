"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const oauthError = searchParams.get("error");
  const verifiedOk = searchParams.get("verified") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthError === "account_limit_reached"
      ? "Only one account per device or IP address is allowed. Please sign in to your existing account."
      : oauthError === "invalid_verification_token" || oauthError === "expired_verification_token"
        ? "Email verification link is invalid or expired. Sign in to resend a fresh link."
        : oauthError
          ? "Google sign-in could not be completed. Use email/password below."
          : null
  );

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
      window.dispatchEvent(new Event("amb:refresh-bar"));
      router.push(nextPath.startsWith("/") ? nextPath : "/");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="studio-dot-backdrop flex flex-1 items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <img
            src="/logo-icon.png?v=2"
            alt="AI Content Remover Logo"
            width={56}
            height={48}
            className="h-12 w-14 shrink-0 rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 shadow-xs"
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
            Email verified successfully! You can sign in below.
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
            href={`/register?next=${encodeURIComponent(nextPath)}`}
            className="font-semibold text-[#2563EB] hover:underline"
          >
            Create free account
          </Link>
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
      <Suspense fallback={<div className="flex-1" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
