"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { HardDrive, Trash2 } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { StudioBar } from "@/components/StudioBar";

interface SettingsPayload {
  workspace: { name: string };
  settings: {
    defaultStripMetadata: boolean;
    preserveColorProfile: boolean;
  } | null;
  storage: {
    usedBytes: number;
    quotaBytes: number;
    plan?: "FREE" | "PRO";
    retentionHours?: number;
    assetCount?: number;
    versionCount?: number;
  };
}

export function SettingsView() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [defaultStrip, setDefaultStrip] = useState(true);
  const [preserveColor, setPreserveColor] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);

  async function load() {
    const sRes = await fetch("/api/v1/settings");
    if (sRes.ok) {
      const s = (await sRes.json()) as SettingsPayload;
      setData(s);
      setWorkspaceName(s.workspace.name);
      setDefaultStrip(s.settings?.defaultStripMetadata ?? true);
      setPreserveColor(s.settings?.preserveColorProfile ?? true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/v1/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceName,
        defaultStripMetadata: defaultStrip,
        preserveColorProfile: preserveColor,
      }),
    });
    if (res.ok) {
      setNotice("Preferences saved.");
      await load();
    }
  }

  async function purgeAllMedia() {
    if (
      !window.confirm(
        "Delete all uploaded media and processed exports from storage?"
      )
    ) {
      return;
    }
    setPurging(true);
    try {
      const res = await fetch("/api/v1/settings", { method: "DELETE" });
      if (res.ok) {
        setNotice("Cleared all workspace media.");
        await load();
      }
    } finally {
      setPurging(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            Workspace Settings
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure your privacy defaults and manage archived files ({data?.storage.plan === "PRO" ? "250 MB · 1-month retention" : "50 MB Free · auto-deleted every 48h"}).
          </p>
        </div>

        {notice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        ) : null}

        {/* Workshop Storage Usage */}
        {(() => {
          const used = data?.storage.usedBytes ?? 0;
          const quota = Math.max(1, data?.storage.quotaBytes ?? 50 * 1024 * 1024);
          const pct = Math.min(100, Math.round((used / quota) * 100));
          const remaining = Math.max(0, quota - used);
          return (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      Workshop Storage
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {data?.storage.plan === "PRO"
                        ? "Pro Plan · 250 MB storage · 1-month auto-retention"
                        : "Free Plan · 50 MB storage · auto-deleted every 48 hours"}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {formatBytes(used)} / {formatBytes(quota)} ({pct}%)
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full transition-all ${
                    pct >= 90 ? "bg-rose-500" : pct >= 75 ? "bg-amber-500" : "bg-[#2563EB]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
                <span>
                  {formatBytes(remaining)} available · {data?.storage.assetCount ?? 0} files ·{" "}
                  {data?.storage.versionCount ?? 0} cleaned exports
                </span>
              </div>
            </div>
          );
        })()}

        <form
          onSubmit={save}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-xs shadow-xs"
        >
          <div>
            <label className="mb-1.5 block font-semibold text-slate-700">
              Workspace name
            </label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="space-y-2.5 pt-1 text-slate-700">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={defaultStrip}
                onChange={(e) => setDefaultStrip(e.target.checked)}
                className="accent-[#2563EB]"
              />
              Default to stripping personal & generator metadata on export
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={preserveColor}
                onChange={(e) => setPreserveColor(e.target.checked)}
                className="accent-[#2563EB]"
              />
              Convert output color profiles to sRGB
            </label>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
          >
            Save Preferences
          </button>
        </form>

        {/* Developer REST API */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <div>
            <p className="font-display font-bold text-slate-900">Developer REST API &amp; Bearer Keys</p>
            <p className="mt-0.5 text-slate-500">
              Generate <code className="font-mono-tabular text-slate-800">acr_live_...</code> keys
              for automated pipelines, bulk watermark cleanup, and text scrubbing.
            </p>
          </div>
          <Link
            href="/developers"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 font-semibold text-slate-800 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB]"
          >
            Manage API Keys →
          </Link>
        </div>

        {/* Clear Media */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-xs">
          <div>
            <p className="font-display font-bold text-rose-900">Clear Workspace Media</p>
            <p className="mt-0.5 text-rose-700">
              Deletes all uploaded originals, rendered versions, and reports from disk.
            </p>
          </div>
          <button
            type="button"
            disabled={purging}
            onClick={purgeAllMedia}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {purging ? "Clearing..." : "Clear All Media"}
          </button>
        </div>
      </main>
    </div>
  );
}
