"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { HardDrive, LogIn, LogOut, Plus, Sparkles, UserPlus } from "lucide-react";
import { formatBytes } from "@/lib/format";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";

const PUBLIC_TABS = [
  { href: "/", label: "Workbench" },
  { href: "/metadata-inspector", label: "Inspector" },
  { href: "/compare", label: "Compare" },
  { href: "/guides", label: "Guides" },
  { href: "/billing", label: "Billing" },
];

const WORKSPACE_TABS = [
  { href: "/", label: "Workbench" },
  { href: "/library", label: "Archive" },
  { href: "/jobs", label: "Queue" },
  { href: "/guides", label: "Guides" },
  { href: "/billing", label: "Billing" },
  { href: "/settings", label: "Settings" },
];

interface AuthSnapshot {
  authenticated: boolean;
  isAdmin?: boolean;
  user: { id: string; email: string; name: string; isGuest?: boolean } | null;
  workspace?: {
    id: string;
    name: string;
    storageQuotaBytes: number;
    storageUsedBytes?: number;
  } | null;
  billing: {
    plan: "FREE" | "STARTER" | "PRO";
    isPaid?: boolean;
    isPro: boolean;
    quota: {
      imageUsed: number;
      imageLimit: number;
      videoUsed: number;
      videoLimit: number;
      documentUsed: number;
      documentLimit: number;
      audioUsed?: number;
      audioLimit?: number;
    };
  } | null;
}

export function StudioBar({
  onAddMedia,
  rightSlot,
}: {
  onAddMedia?: () => void;
  rightSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [activeJobs, setActiveJobs] = useState(0);
  const [ffmpegOk, setFfmpegOk] = useState<boolean | null>(null);
  const [authInfo, setAuthInfo] = useState<AuthSnapshot | null>(null);

  const refreshBar = useCallback(async () => {
    try {
      const meRes = await fetch("/api/v1/auth/me");
      if (meRes.ok) {
        const me = (await meRes.json()) as AuthSnapshot;
        setAuthInfo(me);
        if (me.authenticated) {
          const jobsRes = await fetch("/api/v1/jobs");
          if (jobsRes.ok) {
            const j = await jobsRes.json();
            const running = (j.jobs || []).filter(
              (x: { status: string }) =>
                x.status === "QUEUED" || x.status === "RUNNING"
            ).length;
            setActiveJobs(running);
            return running;
          }
        } else {
          setActiveJobs(0);
        }
      }
    } catch {
      // ignore transient network glitches
    }
    return 0;
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastHealthAt = 0;
    let lastHealthOk = false;

    async function poll() {
      const running = await refreshBar();
      const now = Date.now();
      if (lastHealthAt === 0 || !lastHealthOk || now - lastHealthAt >= 60_000) {
        try {
          const healthRes = await fetch("/api/v1/health");
          if (alive) {
            const h = await healthRes.json().catch(() => null);
            const ok = Boolean(h?.checks?.ffmpeg && h?.checks?.ffprobe);
            setFfmpegOk(ok);
            lastHealthOk = ok;
            lastHealthAt = Date.now();
          }
        } catch {
          // ignore transient errors
        }
      }

      if (alive) {
        const delay =
          running > 0 ? 3000 : pathname.startsWith("/jobs") ? 5000 : 20_000;
        timer = setTimeout(() => void poll(), delay);
      }
    }

    const onCustomRefresh = () => {
      void refreshBar();
    };
    window.addEventListener("acr:refresh-bar", onCustomRefresh);
    void poll();

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      window.removeEventListener("acr:refresh-bar", onCustomRefresh);
    };
  }, [pathname, refreshBar]);

  async function signOut() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setAuthInfo({ authenticated: false, user: null, billing: null });
    setActiveJobs(0);
    window.dispatchEvent(new Event("acr:refresh-bar"));
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="liquid-glass-bar sticky top-0 z-40 shrink-0 border-b border-slate-200/80">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-2.5 gap-y-2 px-3 py-2 sm:px-5 xl:h-[64px] xl:flex-nowrap xl:gap-3 xl:py-0">
        <div className="flex shrink-0 items-center gap-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 sm:gap-2.5">
            <img
              src="/logo-nav.webp?v=3"
              alt="AI Content Remover geometric logo mark"
              title="AI Content Remover home studio"
              width={58}
              height={40}
              className="h-8 w-11 shrink-0 rounded-lg border border-slate-200/80 bg-white object-contain p-0.5 shadow-xs sm:h-10 sm:w-[58px] sm:rounded-xl"
            />
            <span className="font-display whitespace-nowrap text-sm font-bold tracking-tight text-slate-900 sm:text-base xl:text-[17px]">
              AI Content Remover
            </span>
          </Link>

          <span
            title={ffmpegOk ? "FFmpeg & Sharp online" : "Checking engine status"}
            className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap 2xl:inline-flex ${ffmpegOk === false
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${ffmpegOk === true
                ? "bg-emerald-500"
                : ffmpegOk === false
                  ? "bg-rose-500"
                  : "bg-slate-400"
                }`}
            />
            {ffmpegOk === false ? "FFmpeg missing" : "Engine Ready"}
          </span>
        </div>

        <nav
          aria-label="Studio navigation"
          className="order-3 flex w-full items-center justify-between gap-0.5 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 sm:gap-1 xl:order-none xl:w-auto xl:min-w-0 xl:shrink xl:justify-start"
        >
          {(authInfo?.authenticated ? WORKSPACE_TABS : PUBLIC_TABS).map((t) => {
            const active =
              t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[34px] flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors sm:px-2.5 sm:py-1.5 sm:text-[13px] xl:flex-none xl:px-3 ${active
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
              >
                <span className="relative z-10">{t.label}</span>
                {t.href === "/jobs" && activeJobs > 0 ? (
                  <span className="relative z-10 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#2563EB] px-1 font-mono-tabular text-[11px] font-semibold text-white">
                    {activeJobs}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {rightSlot}

          {authInfo?.authenticated && authInfo.billing ? (
            <>
              {authInfo.isAdmin ? (
                <Link
                  href="/admin"
                  className="hidden shrink-0 items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-purple-800 transition-colors hover:bg-purple-100 md:inline-flex"
                >
                  Admin
                </Link>
              ) : null}
              {authInfo.user?.isGuest ? (
                <>
                  <span className="hidden shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-amber-800 md:inline-flex">
                    Guest Trial
                  </span>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 sm:min-h-[38px] sm:px-3 sm:text-[13px]"
                  >
                    <LogIn className="h-3.5 w-3.5 text-slate-500 sm:h-4 sm:w-4" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href="/register"
                    className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-[#2563EB] transition-colors hover:bg-blue-100 sm:inline-flex"
                  >
                    <span>Sign Up</span>
                  </Link>
                </>
              ) : (
                <>
                  {authInfo.workspace ? (
                    <Link
                      href="/settings"
                      title="Workshop Storage Used"
                      className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-tabular text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 2xl:inline-flex"
                    >
                      <HardDrive className="h-3.5 w-3.5 text-slate-500" />
                      <span>
                        {formatBytes(authInfo.workspace.storageUsedBytes ?? 0)} /{" "}
                        {formatBytes(authInfo.workspace.storageQuotaBytes)}
                      </span>
                    </Link>
                  ) : null}

                  <Link
                    href="/billing"
                    title={`Quota: ${authInfo.billing.quota.imageUsed}/${authInfo.billing.quota.imageLimit} IMG · ${authInfo.billing.quota.videoUsed}/${authInfo.billing.quota.videoLimit} VID · ${authInfo.billing.quota.audioUsed ?? 0}/${authInfo.billing.quota.audioLimit ?? FREE_QUOTA_DEFAULTS.audioPerDay} AUD · ${authInfo.billing.quota.documentUsed ?? 0}/${authInfo.billing.quota.documentLimit ?? FREE_QUOTA_DEFAULTS.documentsPerDay} DOC (Starter $${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Pro $${PRO_PLAN_DEFAULTS.priceUsdFormatted})`}
                    className={`hidden shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs font-semibold whitespace-nowrap transition-colors md:inline-flex ${authInfo.billing.isPro
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : authInfo.billing.plan === "STARTER"
                        ? "border-blue-200 bg-blue-50 text-[#2563EB] hover:bg-blue-100"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                    {authInfo.billing.isPro ? (
                      <span>PRO</span>
                    ) : authInfo.billing.plan === "STARTER" ? (
                      <span>
                        STARTER · {authInfo.billing.quota.imageUsed}/{authInfo.billing.quota.imageLimit} IMG
                      </span>
                    ) : (
                      <span>
                        {authInfo.billing.quota.imageUsed}/{authInfo.billing.quota.imageLimit} IMG ·{" "}
                        {authInfo.billing.quota.videoUsed}/{authInfo.billing.quota.videoLimit} VID
                      </span>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={signOut}
                    aria-label="Sign out"
                    title={`Sign out (${authInfo.user?.email || ""})`}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 sm:min-h-[38px] sm:px-3 sm:text-[13px]"
                  >
                    <LogOut className="h-3.5 w-3.5 text-slate-500 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 sm:min-h-[38px] sm:px-3 sm:text-[13px]"
              >
                <LogIn className="h-3.5 w-3.5 text-slate-500 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-[#2563EB] transition-colors hover:bg-blue-100 sm:inline-flex"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Sign Up</span>
              </Link>
            </>
          )}

          {onAddMedia ? (
            <button
              type="button"
              onClick={onAddMedia}
              aria-label="Add media file"
              className="inline-flex min-h-[36px] min-w-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors hover:bg-[#1D4ED8] sm:min-h-[38px] sm:px-3.5 sm:text-[13px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add Media</span>
            </button>
          ) : (
            <Link
              href="/"
              aria-label="Open Studio"
              className="inline-flex min-h-[36px] min-w-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors hover:bg-[#1D4ED8] sm:min-h-[38px] sm:px-3.5 sm:text-[13px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Open Studio</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
