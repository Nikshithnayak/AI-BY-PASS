"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CreditCard,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { formatBytes } from "@/lib/format";

interface ManualUtrClaim {
  id: string;
  userId: string;
  email: string;
  plan: "STARTER" | "PRO";
  amount: string;
  currency: string;
  orderId: string | null;
  paymentId: string | null;
  utr: string;
  submittedAt: string;
}

interface OverviewData {
  metrics: {
    registeredUsers: number;
    guestUsers: number;
    starterSubscribers: number;
    proSubscribers: number;
    totalMediaAssets: number;
    totalCleanVersions: number;
    totalJobs: number;
    totalBytesStored: number;
  };
  integrations?: {
    youpiEnabled?: boolean;
    youpiPaymentMethod?: string;
    stripeEnabled?: boolean;
    razorpayEnabled?: boolean;
  };
  pendingManualUpi?: ManualUtrClaim[];
  recentPayments: Array<{
    id: string;
    provider: string;
    plan: string;
    amount: string;
    currency: string;
    status: string;
    createdAt: string;
    user: { email: string; name: string };
  }>;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  plan: "FREE" | "STARTER" | "PRO";
  emailVerified: boolean;
  isGuest: boolean;
  createdAt: string;
  assetCount: number;
  sessionCount: number;
  usedBytes: number;
}

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [query, setQuery] = useState("");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmin = useCallback(async (searchTerm = "") => {
    setLoading(true);
    try {
      const [ovRes, usrRes] = await Promise.all([
        fetch("/api/v1/admin/overview"),
        fetch(`/api/v1/admin/users?q=${encodeURIComponent(searchTerm)}`),
      ]);
      if (ovRes.status === 401 || ovRes.status === 403 || usrRes.status === 403) {
        setForbidden(true);
        return;
      }
      setForbidden(false);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (usrRes.ok) {
        const j = await usrRes.json();
        setUsers(j.users || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin("");
  }, [loadAdmin]);

  async function setPlan(
    userId: string,
    plan: "FREE" | "STARTER" | "PRO",
    claim?: { paymentId?: string | null; orderId?: string | null; utr?: string }
  ) {
    setBusyUserId(userId);
    setNotice(null);
    const res = await fetch("/api/v1/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        plan,
        ...(claim?.paymentId ? { paymentId: claim.paymentId } : {}),
        ...(claim?.orderId ? { orderId: claim.orderId } : {}),
        ...(claim?.utr ? { utr: claim.utr } : {}),
      }),
    });
    setBusyUserId(null);
    if (res.ok) {
      setNotice(
        claim?.utr
          ? `Approved UTR ${claim.utr} and activated ${plan}!`
          : `Updated plan to ${plan}.`
      );
      await loadAdmin(query);
    } else {
      const errJson = await res.json().catch(() => null);
      setNotice(errJson?.error?.message || "Could not update subscription plan.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Operator Console
            </p>
            <h1 className="font-display mt-0.5 text-xl font-bold tracking-tight text-slate-900">
              AI Content Remover Admin Dashboard
            </h1>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Workbench
          </Link>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
          </div>
        ) : forbidden ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-xs shadow-xs">
            <ShieldAlert className="mx-auto h-7 w-7 text-rose-600" />
            <h2 className="font-display mt-2 text-base font-bold text-slate-900">
              Administrator Access Required
            </h2>
            <p className="mt-1 text-slate-500">
              Sign in with the configured administrator email to view revenue, storage, and users.
            </p>
            <Link
              href="/login?next=/admin"
              className="mt-4 inline-flex rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <>
            {notice ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                {notice}
              </div>
            ) : null}

            {overview ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                    Registered Users
                  </p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
                    {overview.metrics.registeredUsers}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    + {overview.metrics.guestUsers} active guest trials
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
                    Paid Plans
                  </p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
                    {overview.metrics.starterSubscribers + overview.metrics.proSubscribers}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {overview.metrics.starterSubscribers} Starter · {overview.metrics.proSubscribers} Pro
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Activity className="h-3.5 w-3.5 text-[#2563EB]" />
                    Processed Assets
                  </p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
                    {overview.metrics.totalCleanVersions}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    from {overview.metrics.totalMediaAssets} uploads · {overview.metrics.totalJobs} jobs
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Storage Occupied</p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
                    {formatBytes(overview.metrics.totalBytesStored)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Live bucket + clean exports</p>
                </div>
              </div>
            ) : null}

            {overview?.integrations ? (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[11px] shadow-xs">
                <span className="font-semibold text-slate-700">Payment Gateways:</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    overview.integrations.youpiEnabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  YouPI-PG ({overview.integrations.youpiPaymentMethod || "UPI"}):{" "}
                  {overview.integrations.youpiEnabled ? "Connected" : "Off"}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    overview.integrations.razorpayEnabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  Razorpay: {overview.integrations.razorpayEnabled ? "On" : "Off"}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    overview.integrations.stripeEnabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  Stripe: {overview.integrations.stripeEnabled ? "On" : "Off"}
                </span>
              </div>
            ) : null}

            {overview?.pendingManualUpi && overview.pendingManualUpi.length > 0 ? (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 text-xs shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      Pending Manual UPI Claims ({overview.pendingManualUpi.length})
                    </h2>
                    <p className="text-[11px] text-amber-900">
                      Match the 12-digit UTR in your SBI UPI statement (`nikshithnayak6@oksbi`), then
                      click Approve to activate Starter or Pro immediately.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white">
                  {overview.pendingManualUpi.map((claim) => (
                    <div
                      key={claim.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {claim.email || claim.userId} · {claim.plan} ({claim.currency} {claim.amount})
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-600">
                          UTR: <strong className="text-slate-950">{claim.utr || "N/A"}</strong> · Order{" "}
                          {claim.orderId || "-"} · {new Date(claim.submittedAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!claim.userId || busyUserId === claim.userId}
                        onClick={() =>
                          void setPlan(claim.userId, claim.plan, {
                            paymentId: claim.paymentId,
                            orderId: claim.orderId,
                            utr: claim.utr,
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Approve &amp; Activate {claim.plan}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* User Directory */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-sm font-bold text-slate-900">User Directory</h2>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter email or name..."
                      className="rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadAdmin(query)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                  >
                    Search
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Account</th>
                      <th className="py-2 pr-3">Plan</th>
                      <th className="py-2 pr-3">Assets / Size</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-slate-900">
                            {u.name} {u.isGuest ? "(Guest)" : ""}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-slate-800">
                            {u.plan}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono-tabular text-[11px] text-slate-600">
                          {u.assetCount} files · {formatBytes(u.usedBytes)}
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {(["FREE", "STARTER", "PRO"] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                disabled={busyUserId === u.id || u.plan === p}
                                onClick={() => void setPlan(u.id, p)}
                                className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                              >
                                Set {p}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Payments */}
            {overview && overview.recentPayments.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
                <h2 className="font-display mb-3 text-sm font-bold text-slate-900">
                  Recent Payments (YouPI-PG · Stripe · Razorpay)
                </h2>
                <div className="divide-y divide-slate-100">
                  {overview.recentPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {p.user.email} · {p.plan}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Provider: {p.provider} · {new Date(p.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span className="font-mono-tabular rounded bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        {p.currency} {p.amount} · {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
