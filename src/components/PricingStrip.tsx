import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { SHARED_PRICING_PLANS } from "@/lib/pricing";

export function PricingStrip({
  compact = false,
  className = "",
  heading = "Transparent Studio Plans (USD Billing)",
}: {
  compact?: boolean;
  className?: string;
  heading?: string;
}) {
  return (
    <section
      aria-label="Unified Plan Pricing"
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base">
            {heading}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Zero-upload browser inspection is unlimited and free. Upgrade only when you need
            visible watermark reconstruction, 4K 60fps enhancement, or higher monthly quotas.
          </p>
        </div>
        <Link
          href="/billing"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-white hover:text-[#2563EB]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          Compare Plans &amp; Billing
        </Link>
      </div>

      <div className={`mt-4 grid gap-3 ${compact ? "md:grid-cols-3" : "lg:grid-cols-3"}`}>
        {SHARED_PRICING_PLANS.map((tier) => (
          <div
            key={tier.id}
            className={`rounded-xl border p-4 ${
              tier.id === "pro"
                ? "border-blue-300 bg-blue-50/40"
                : tier.id === "starter"
                  ? "border-slate-300 bg-slate-50/60"
                  : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold text-slate-900">
                {tier.name}
              </span>
              {tier.badge ? (
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] ring-1 ring-blue-200">
                  {tier.badge}
                </span>
              ) : null}
            </div>
            <p className="font-display mt-2 text-2xl font-bold text-slate-900">
              {tier.priceDisplay}
              <span className="text-[11px] font-medium text-slate-500">
                {" "}
                {tier.billingCycleLabel}
              </span>
            </p>
            <p className="mt-1 font-mono-tabular text-[11px] font-medium text-slate-600">
              {tier.dailyOrMonthlySummary}
            </p>
            {!compact ? (
              <ul className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                {tier.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
