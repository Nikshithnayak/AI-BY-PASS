"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Code2,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export default function DevelopersPage() {
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [plan, setPlan] = useState<"FREE" | "STARTER" | "PRO">("FREE");
  const [canUseApi, setCanUseApi] = useState(false);
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [keyName, setKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/keys");
      if (res.status === 401) {
        setUnauthenticated(true);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load API keys");
      }
      setUnauthenticated(false);
      setPlan(json.plan || "FREE");
      setCanUseApi(Boolean(json.canUseApi));
      setKeys(json.keys || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load API keys");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  async function createKey(e: FormEvent) {
    e.preventDefault();
    if (!keyName.trim()) return;
    setCreating(true);
    setError(null);
    setFreshKey(null);
    setCopied(false);
    try {
      const res = await fetch("/api/v1/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not create API key");
      }
      setFreshKey(json.apiKey);
      setKeyName("");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key");
    } finally {
      setCreating(false);
    }
  }

  async function revokeKey(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadKeys();
    } else {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message || "Could not revoke API key");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <Code2 className="h-3.5 w-3.5" />
              Developer REST API
            </p>
            <h1 className="font-display mt-0.5 text-xl font-bold tracking-tight text-slate-900">
              Bearer API Keys &amp; Automation Endpoints
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Automate watermark removal, metadata scrubbing, and Unicode text hygiene using{" "}
              <code className="font-mono-tabular text-slate-700">Authorization: Bearer acr_live_...</code>
            </p>
          </div>
          <Link
            href="/billing"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Plan: {plan}
          </Link>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {freshKey ? (
          <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold">New API Key Created — Copy it now (never shown again)</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(freshKey);
                  setCopied(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-800"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Key"}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-white px-3 py-2 font-mono-tabular text-[11px] text-slate-900 ring-1 ring-emerald-200">
              {freshKey}
            </pre>
          </div>
        ) : null}

        {loading ? (
          <div className="flex h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
          </div>
        ) : unauthenticated ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs shadow-xs">
            <p className="font-semibold text-slate-800">Sign in to manage REST API keys</p>
            <div className="mt-4 flex justify-center gap-2">
              <Link
                href="/login?next=/developers"
                className="rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Sign In
              </Link>
              <Link
                href="/register?next=/developers"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="font-display text-sm font-bold text-slate-900">Your API Keys</h2>
                </div>
                {!canUseApi ? (
                  <Link
                    href="/billing"
                    className="rounded-lg bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    Upgrade to Starter (₹89) or Pro (₹249) to create keys →
                  </Link>
                ) : null}
              </div>

              {canUseApi ? (
                <form onSubmit={createKey} className="mt-4 flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    placeholder="Key label (e.g. Production CI Pipeline)"
                    className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    Create API Key
                  </button>
                </form>
              ) : null}

              <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {keys.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No API keys created yet.</p>
                ) : (
                  keys.map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{k.name}</p>
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                          {k.keyPrefix}•••••••• · Created {new Date(k.createdAt).toLocaleDateString()}
                          {k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      {k.revokedAt ? (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          Revoked
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void revokeKey(k.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                <h2 className="font-display text-sm font-bold text-slate-900">Quickstart Examples</h2>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono-tabular text-[11px] leading-relaxed text-slate-100">{`# 1. Clean AI text & invisible zero-width tokens
curl -X POST https://www.aicontentremover.in/api/v1/text/clean \\
  -H "Authorization: Bearer acr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"Hello\\u200B world","humanizeText":true}'

# 2. Request presigned upload URL for an image, video, audio, or PDF/DOCX
curl -X POST https://www.aicontentremover.in/api/v1/uploads/presign \\
  -H "Authorization: Bearer acr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"filename":"photo.webp","contentType":"image/webp","sizeBytes":245120}'`}</pre>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
