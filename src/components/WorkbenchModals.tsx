"use client";

import Link from "next/link";
import { LogIn, Sparkles, UserPlus } from "lucide-react";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";

export function WorkbenchModals({
  authModalOpen,
  onCloseAuthModal,
  upgradeMessage,
  onCloseUpgradeMessage,
  userPlan,
}: {
  authModalOpen: boolean;
  onCloseAuthModal: () => void;
  upgradeMessage: string | null;
  onCloseUpgradeMessage: () => void;
  userPlan: "FREE" | "STARTER" | "PRO";
}) {
  return (
    <>
      {authModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="auth-modal-title"
              className="font-display text-base font-bold text-slate-900"
            >
              Daily guest trial limit reached
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Free accounts include {FREE_QUOTA_DEFAULTS.imagesPerDay} images,{" "}
              {FREE_QUOTA_DEFAULTS.videosPerDay} video, {FREE_QUOTA_DEFAULTS.audioPerDay} audio,
              and {FREE_QUOTA_DEFAULTS.documentsPerDay} docs per UTC day with{" "}
              {FREE_QUOTA_DEFAULTS.storageMb} MB storage ({FREE_QUOTA_DEFAULTS.retentionHours}h
              auto-delete). Starter (${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlocks 20
              images, 10 videos, Watermark Remover &amp; 4K Boost. Pro ($
              {PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) gives {PRO_PLAN_DEFAULTS.storageMb} MB storage
              &amp; unlimited cleans.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Link
                href="/login"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In
              </Link>
              <Link
                href="/register"
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Create Free Account
              </Link>
              <button
                type="button"
                onClick={onCloseAuthModal}
                className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {upgradeMessage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center gap-2 text-[#2563EB]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <h2
                id="upgrade-modal-title"
                className="font-display text-base font-bold text-slate-900"
              >
                {userPlan === "FREE" ? "Upgrade Required" : "Monthly Quota Reached"}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {upgradeMessage}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Link
                href="/billing"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {userPlan === "STARTER"
                  ? `Upgrade to Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo)`
                  : `See Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) & Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo)`}
              </Link>
              {userPlan === "FREE" ? (
                <Link
                  href="/register"
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Another Free Account
                </Link>
              ) : null}
              <button
                type="button"
                onClick={onCloseUpgradeMessage}
                className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
