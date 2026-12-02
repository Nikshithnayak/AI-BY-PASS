"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Check,
  Download,
  Layers,
  Loader2,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { formatBytes, formatDuration, formatRelativeDate } from "@/lib/format";
import {
  SYSTEM_DOCUMENT_PRESETS,
  SYSTEM_IMAGE_PRESETS,
  SYSTEM_VIDEO_PRESETS,
} from "@/lib/presets";
import { StudioBar } from "@/components/StudioBar";

interface ArchiveItem {
  id: string;
  originalName: string;
  mediaType: "IMAGE" | "VIDEO" | "DOCUMENT";
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  createdAt: string;
  versions: Array<{
    id: string;
    versionNumber: number;
    sizeBytes: number;
    metadataStripped: boolean;
  }>;
  provenanceRecords: Array<{ status: string; manifestPresent: boolean }>;
  metadataReports: Array<{ riskLevel: string }>;
}

export function ArchiveView() {
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [mediaType, setMediaType] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [batchType, setBatchType] = useState<"IMAGE" | "VIDEO" | "DOCUMENT">("IMAGE");
  const [batchPresetKey, setBatchPresetKey] = useState(SYSTEM_IMAGE_PRESETS[0].key);
  const [batchBusy, setBatchBusy] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{ usedBytes: number; quotaBytes: number } | null>(
    null
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ sort, limit: "80" });
      if (q.trim()) qs.set("q", q.trim());
      if (mediaType !== "ALL") qs.set("mediaType", mediaType);
      const [res, meRes] = await Promise.all([
        fetch(`/api/v1/media?${qs.toString()}`),
        fetch("/api/v1/auth/me"),
      ]);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Failed to load archive");
      setItems(json.items || []);
      if (meRes.ok) {
        const meJson = await meRes.json().catch(() => null);
        if (meJson?.workspace) {
          setStorageInfo({
            usedBytes: meJson.workspace.storageUsedBytes ?? 0,
            quotaBytes: meJson.workspace.storageQuotaBytes ?? 50 * 1024 * 1024,
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load media");
    } finally {
      setLoading(false);
    }
  }, [q, mediaType, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggle(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/v1/media/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await load();
    }
  }

  async function runBatch() {
    if (selectedIds.length === 0) return;
    setBatchBusy(true);
    setError(null);
    setNotice(null);
    try {
      const preset =
        batchType === "IMAGE"
          ? SYSTEM_IMAGE_PRESETS.find((p) => p.key === batchPresetKey)
          : batchType === "DOCUMENT"
            ? SYSTEM_DOCUMENT_PRESETS.find((p) => p.key === batchPresetKey)
            : SYSTEM_VIDEO_PRESETS.find((p) => p.key === batchPresetKey);
      if (!preset) return;
      const res = await fetch("/api/v1/batch/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetIds: selectedIds,
          mediaType: batchType,
          params: { ...preset, consentToDropProvenance: true },
        }),
      });
      const json = await res.json();
      if (res.status === 402 || json?.error?.code === "SUBSCRIPTION_REQUIRED") {
        setError(
          `${json?.error?.message || "Plan quota reached."} Upgrade to Starter (₹89 / ~$0.96) or Pro Unlimited (₹249 / ~$2.69).`
        );
        return;
      }
      if (!res.ok) throw new Error(json?.error?.message || "Batch failed");
      window.dispatchEvent(new Event("acr:refresh-bar"));
      setNotice(`Queued ${json.count} jobs (Batch ${json.batchId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch failed");
    } finally {
      setBatchBusy(false);
    }
  }

  async function exportZip() {
    if (selectedIds.length === 0) return;
    setZipBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/batch/export-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetIds: selectedIds, preferProcessed: true }),
      });
      if (!res.ok) throw new Error("ZIP export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ai-content-remover-export.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ZIP export failed");
    } finally {
      setZipBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-[1180px] flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Media Archive
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {items.length} files
              {storageInfo
                ? ` · Storage used: ${formatBytes(storageInfo.usedBytes)} / ${formatBytes(storageInfo.quotaBytes)}`
                : ""}{" "}
              · 50 MB Free (48h auto-delete) · 250 MB Pro (1-month storage)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter filename..."
                className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter media type"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs"
            >
              <option value="ALL">All types</option>
              <option value="IMAGE">Images</option>
              <option value="VIDEO">Videos</option>
              <option value="AUDIO">Audio (MP3/WAV/M4A/FLAC)</option>
              <option value="DOCUMENT">Documents (PDF/DOCX/PPTX)</option>
            </select>
            <select
              aria-label="Sort order"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="size_desc">Largest</option>
              <option value="name_asc">Name A–Z</option>
            </select>
          </div>
        </div>

        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <span>{error}</span>
            <Link href="/billing" className="font-semibold text-[#2563EB] underline">
              Upgrade (Starter ₹89 · Pro ₹249)
            </Link>
          </div>
        ) : null}

        {notice ? (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <span>{notice}</span>
            <Link href="/jobs" className="font-semibold underline">
              Open Queue
            </Link>
          </div>
        ) : null}

        {selectedIds.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <Layers className="h-4 w-4 text-[#2563EB]" />
              <span>{selectedIds.length} selected</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchType}
                onChange={(e) => {
                  const t = e.target.value as "IMAGE" | "VIDEO" | "DOCUMENT";
                  setBatchType(t);
                  setBatchPresetKey(
                    t === "IMAGE"
                      ? SYSTEM_IMAGE_PRESETS[0].key
                      : t === "DOCUMENT"
                        ? SYSTEM_DOCUMENT_PRESETS[0].key
                        : SYSTEM_VIDEO_PRESETS[0].key
                  );
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="IMAGE">Image preset</option>
                <option value="VIDEO">Video preset</option>
                <option value="DOCUMENT">Document preset</option>
              </select>
              <select
                value={batchPresetKey}
                onChange={(e) => setBatchPresetKey(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                {(batchType === "IMAGE"
                  ? SYSTEM_IMAGE_PRESETS
                  : batchType === "DOCUMENT"
                    ? SYSTEM_DOCUMENT_PRESETS
                    : SYSTEM_VIDEO_PRESETS
                ).map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={batchBusy}
                onClick={runBatch}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {batchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Run Batch
              </button>
              <button
                type="button"
                disabled={zipBusy}
                onClick={exportZip}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
              >
                {zipBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Archive className="h-3.5 w-3.5 text-slate-500" />
                )}
                Download ZIP
              </button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-xs">
            <p className="font-display text-sm font-semibold text-slate-900">
              Archive is empty
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Drop images or videos into the Workbench to inspect and process them.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
            >
              <Upload className="h-3.5 w-3.5" />
              Go to Workbench
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all media"
                      checked={selectedIds.length === items.length && items.length > 0}
                      onChange={() =>
                        setSelectedIds(
                          selectedIds.length === items.length
                            ? []
                            : items.map((i) => i.id)
                        )
                      }
                      className="accent-[#2563EB]"
                    />
                  </th>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Dimensions</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Modified</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const latest = item.versions[0];
                  const risk = item.metadataReports[0]?.riskLevel || "LOW";
                  const hasC2pa = item.provenanceRecords[0]?.manifestPresent;
                  const checked = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={
                        checked ? "bg-blue-50/40" : "hover:bg-slate-50/70"
                      }
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.originalName}`}
                          checked={checked}
                          onChange={() => toggle(item.id)}
                          className="accent-[#2563EB]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/?assetId=${item.id}`}
                          className="flex items-center gap-3 font-medium text-slate-900 hover:text-[#2563EB]"
                        >
                          <img
                            src={`/api/v1/media/${item.id}/thumbnail`}
                            alt={`Thumbnail preview of ${item.originalName}`}
                            width={56}
                            height={40}
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-14 shrink-0 rounded-md border border-slate-200 bg-slate-100 object-cover"
                          />
                          <span className="max-w-xs truncate font-semibold">
                            {item.originalName}
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-600">
                        {item.mediaType === "DOCUMENT" ? (
                          <>
                            {item.width ?? 1}{" "}
                            {item.format === "pptx" ? "slides" : "pages"} ·{" "}
                            {item.height ?? 0} words · {item.format.toUpperCase()}
                          </>
                        ) : (
                          <>
                            {item.width ?? "?"}×{item.height ?? "?"} ·{" "}
                            {item.format.toUpperCase()}
                            {item.durationSeconds
                              ? ` · ${formatDuration(item.durationSeconds)}`
                              : ""}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-800">
                        {formatBytes(item.sizeBytes)}
                        {latest ? (
                          <span className="ml-1.5 font-semibold text-emerald-600">
                            → {formatBytes(latest.sizeBytes)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {latest?.metadataStripped ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <Check className="h-3 w-3" />
                            Clean · v{latest.versionNumber}
                          </span>
                        ) : hasC2pa ? (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            C2PA Present
                          </span>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold ring-1 ${
                              risk === "HIGH"
                                ? "bg-rose-50 text-rose-700 ring-rose-200"
                                : risk === "MEDIUM"
                                  ? "bg-amber-50 text-amber-800 ring-amber-200"
                                  : "bg-slate-100 text-slate-600 ring-slate-200"
                            }`}
                          >
                            Source · {risk}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatRelativeDate(item.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/?assetId=${item.id}`}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Open
                          </Link>
                          <a
                            href={
                              latest
                                ? `/api/v1/media/${item.id}/download?versionId=${latest.id}`
                                : `/api/v1/media/${item.id}/download`
                            }
                            aria-label={`Download ${item.originalName}`}
                            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            aria-label={`Delete ${item.originalName}`}
                            onClick={() => void deleteItem(item.id)}
                            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
