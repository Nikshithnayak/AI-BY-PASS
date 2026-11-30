"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Could not send reset email.");
        return;
      }
      setSent(json.message || "Reset link sent.");
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />
      <main className="studio-dot-backdrop flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="font-display text-lg font-bold text-slate-900">
            Reset your password
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter your account email and we&apos;ll send a secure reset link via Resend.
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          {sent ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{sent}</span>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-5 space-y-4 text-xs">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block font-semibold text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>Send Reset Link</span>
                {!busy ? <ArrowRight className="h-3.5 w-3.5" /> : null}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            <Link href="/login" className="font-semibold text-[#2563EB] hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
