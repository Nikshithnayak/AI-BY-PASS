"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { StudioBar } from "@/components/StudioBar";

interface SettingsPayload {
  workspace: { name: string };
  settings: {
    defaultStripMetadata: boolean;
    preserveColorProfile: boolean;
    retentionDays: number;
  } | null;
  storage: {
    driver: string;
    usedBytes: number;
    quotaBytes: number;
    retentionHours?: number;
    assetCount: number;
    versionCount: number;
  };
}

export function SettingsView() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [defaultStrip, setDefaultStrip] = useState(true);
  const [preserveColor, setPreserveColor] = useState(true);
  const [retentionDays, setRetentionDays] = useState(2);
  const [notice, setNotice] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);

  async function load() {
    const [sRes, hRes] = await Promise.all([
      fetch("/api/v1/settings"),
      fetch("/api/v1/health"),
    ]);
    if (sRes.ok) {
      const s = (await sRes.json()) as SettingsPayload;
      setData(s);
      setWorkspaceName(s.workspace.name);
      setDefaultStrip(s.settings?.defaultStripMetadata ?? true);
      setPreserveColor(s.settings?.preserveColorProfile ?? true);
      setRetentionDays(Math.min(2, s.settings?.retentionDays ?? 2));
    }
    if (hRes.ok) {
      const h = await hRes.json();
      setHealth(h.checks || null);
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
        retentionDays,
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
            Engine & Storage Settings
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure default privacy rules, monitor local binaries, and manage storage.
          </p>
        </div>

        {notice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        ) : null}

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
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="font-medium text-slate-600">Archive auto-delete</span>
              <input
                type="number"
                min={1}
                max={2}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Math.min(2, Math.max(1, Number(e.target.value) || 2)))}
                className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-tabular text-slate-900"
              />
              <span className="text-[11px] text-slate-500">
                days (max {data?.storage.retentionHours ?? 48}h automatic archive purge · 150 MB quota)
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
          >
            Save Preferences
          </button>
        </form>

        {/* System Diagnostics */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Storage & Binary Diagnostics
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Storage Driver
              </p>
              <p className="font-mono-tabular mt-1 font-semibold uppercase text-slate-900">
                {data?.storage.driver || "local"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Storage Used
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-slate-900">
                {formatBytes(data?.storage.usedBytes)} /{" "}
                {formatBytes(data?.storage.quotaBytes)} ({data?.storage.assetCount ?? 0}{" "}
                originals · {data?.storage.versionCount ?? 0} exports)
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                FFmpeg / FFprobe
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-emerald-700">
                {health?.ffmpeg && health?.ffprobe ? "Available" : "Missing"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Database
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-emerald-700">
                {health?.database ? "Connected" : "Offline"}
              </p>
            </div>
          </div>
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
