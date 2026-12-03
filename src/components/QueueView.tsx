"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Film,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Square,
} from "lucide-react";
import { formatRelativeDate } from "@/lib/format";
import { StudioBar } from "@/components/StudioBar";

interface JobItem {
  id: string;
  jobType: string;
  status: string;
  progress: number;
  statusDetail: string | null;
  errorMessage: string | null;
  resultVersionId: string | null;
  batchId: string | null;
  createdAt: string;
  asset: {
    id: string;
    originalName: string;
    mediaType: string;
  };
}

export function QueueView() {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const qs = filter === "ALL" ? "" : `?status=${filter}`;
    const res = await fetch(`/api/v1/jobs${qs}`);
    if (res.ok) {
      const j = await res.json();
      setJobs(j.jobs || []);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const active = jobs.some((j) => j.status === "QUEUED" || j.status === "RUNNING");
    if (!active) return;
    const t = setInterval(() => void load(), 1000);
    return () => clearInterval(t);
  }, [jobs, load]);

  async function cancelJob(id: string) {
    await fetch(`/api/v1/jobs/${id}/cancel`, { method: "POST" });
    window.dispatchEvent(new Event("acr:refresh-bar"));
    await load();
  }

  async function retryJob(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/jobs/${id}/retry`, { method: "POST" });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      setError(json?.error?.message || "Could not retry job.");
    } else {
      window.dispatchEvent(new Event("acr:refresh-bar"));
    }
    await load();
  }

  const runningCount = jobs.filter((j) => j.status === "RUNNING").length;
  const queuedCount = jobs.filter((j) => j.status === "QUEUED").length;
  const completedCount = jobs.filter((j) => j.status === "COMPLETED").length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-[1040px] flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Processing Queue
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Real-time Sharp image, FFmpeg video, and metadata scrub jobs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              {["ALL", "RUNNING", "QUEUED", "COMPLETED", "FAILED", "CANCELLED"].map(
                (s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFilter(s)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      filter === s
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {s}
                  </button>
                )
              )}
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <span>{error}</span>
            <Link href="/billing" className="font-semibold text-[#2563EB] underline">
              Upgrade (Starter $0.96 · Pro $2.69)
            </Link>
          </div>
        ) : null}

        {/* Real Telemetry Strip */}
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                In Progress
              </p>
              <p className="font-display mt-1 text-lg font-bold text-slate-900">
                {runningCount} {runningCount === 1 ? "job" : "jobs"}
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <RefreshCw className={`h-4 w-4 ${runningCount > 0 ? "animate-spin" : ""}`} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Queue Backlog
              </p>
              <p className="font-display mt-1 text-lg font-bold text-slate-900">
                {queuedCount} pending
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Completed
              </p>
              <p className="font-display mt-1 text-lg font-bold text-emerald-600">
                {completedCount} exports
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Scrub Engine
              </p>
              <p className="font-mono-tabular mt-1 text-sm font-semibold text-slate-900">
                Sharp + FFmpeg
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Cpu className="h-4 w-4" />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-xs">
            <p className="font-display text-sm font-semibold text-slate-900">
              No processing jobs recorded
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload an image or video in the Workbench to run metadata scrubbing or
              transcoding.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
            >
              Open Workbench
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-xs">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      job.status === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-600"
                        : job.status === "FAILED"
                          ? "bg-rose-50 text-rose-600"
                          : job.status === "QUEUED"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-blue-50 text-[#2563EB]"
                    }`}
                  >
                    {job.status === "COMPLETED" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : job.status === "FAILED" ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : job.asset.mediaType === "VIDEO" ? (
                      <Film className="h-4 w-4" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/?assetId=${job.asset.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-[#2563EB]"
                      >
                        {job.asset.originalName}
                      </Link>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-600">
                        {job.jobType}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                          job.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : job.status === "RUNNING"
                              ? "bg-blue-50 text-[#2563EB] ring-1 ring-blue-200"
                              : job.status === "QUEUED"
                                ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                                : job.status === "FAILED"
                                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                  : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {job.errorMessage ? (
                        <span className="font-medium text-rose-600">
                          {job.errorMessage}
                        </span>
                      ) : (
                        job.statusDetail || "Ready"
                      )}{" "}
                      · {formatRelativeDate(job.createdAt)}
                    </p>

                    {job.status === "RUNNING" || job.status === "QUEUED" ? (
                      <div className="mt-2.5 flex max-w-md items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-blue-100">
                          <div
                            className="h-full bg-[#2563EB] transition-all"
                            style={{ width: `${job.progress}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#2563EB]">
                          {job.progress}%
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {job.status === "QUEUED" || job.status === "RUNNING" ? (
                    <button
                      type="button"
                      onClick={() => void cancelJob(job.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Square className="h-3 w-3" />
                      Cancel
                    </button>
                  ) : null}

                  {job.status === "FAILED" || job.status === "CANCELLED" ? (
                    <button
                      type="button"
                      onClick={() => void retryJob(job.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  ) : null}

                  {job.status === "COMPLETED" && job.resultVersionId ? (
                    <a
                      href={`/api/v1/media/${job.asset.id}/download?versionId=${job.resultVersionId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
