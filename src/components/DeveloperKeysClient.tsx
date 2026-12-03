"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function DeveloperKeysClient() {
  const router = useRouter();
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
    <section className="space-y-4">
      <div className="flex items-center justify-end">
        <Link
          href="/billing"
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Current Plan: {plan}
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

      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-display text-sm font-bold text-slate-900">Your API Keys</h2>
          </div>
          {!loading && !unauthenticated && !canUseApi ? (
            <Link
              href="/billing"
              className="rounded-lg bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
            >
              Upgrade to Starter ($0.96/mo) or Pro ($2.69/mo) to create keys →
            </Link>
          ) : null}
        </div>

        {loading ? (
          <div className="mt-4 flex h-24 items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70">
            <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
          </div>
        ) : unauthenticated ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="font-semibold text-slate-800">
              Sign in to generate and manage your Bearer API keys
            </p>
            <div className="mt-3 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => router.push("/login?next=/developers")}
                className="rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => router.push("/register?next=/developers")}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <>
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
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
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
                        {k.lastUsedAt
                          ? ` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}`
                          : ""}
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
          </>
        )}
      </div>
    </section>
  );
}
