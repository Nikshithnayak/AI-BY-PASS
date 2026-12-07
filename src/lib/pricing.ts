export interface PlanFeatureSpec {
  id: "free" | "starter" | "pro";
  name: string;
  badge?: string;
  priceMonthlyUsd: number;
  priceDisplay: string;
  billingCycleLabel: string;
  storageMb: number;
  retentionLabel: string;
  dailyOrMonthlySummary: string;
  highlights: string[];
}

export const FREE_QUOTA_DEFAULTS = {
  imagesPerDay: 3,
  documentsPerDay: 3,
  audioPerDay: 3,
  videosPerDay: 1,
  storageMb: 50,
  retentionHours: 48,
  maxUploadMb: 50,
  maxBatchFiles: 3,
} as const;

export const STARTER_PLAN_DEFAULTS = {
  priceUsdCents: 96,
  priceUsdFormatted: "0.96",
  imagesPerMonth: 20,
  videosPerMonth: 10,
  documentsPerMonth: 20,
  audioPerMonth: 20,
  storageMb: 150,
  retentionDays: 30,
  maxBatchFiles: 15,
} as const;

export const PRO_PLAN_DEFAULTS = {
  priceUsdCents: 269,
  priceUsdFormatted: "2.69",
  storageMb: 250,
  retentionDays: 30,
  maxUploadMb: 250,
  maxBatchFiles: 50,
} as const;

export function formatUsdFromCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function getFreeQuotaSummaryLine(): string {
  return `${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} docs, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio & ${FREE_QUOTA_DEFAULTS.videosPerDay} video/day free (no sign-up needed for browser inspection)`;
}

export const SHARED_PRICING_PLANS: PlanFeatureSpec[] = [
  {
    id: "free",
    name: "Free Studio",
    priceMonthlyUsd: 0,
    priceDisplay: "$0",
    billingCycleLabel: "/ forever",
    storageMb: FREE_QUOTA_DEFAULTS.storageMb,
    retentionLabel: `${FREE_QUOTA_DEFAULTS.retentionHours}h auto-delete`,
    dailyOrMonthlySummary: `${FREE_QUOTA_DEFAULTS.imagesPerDay} IMG · ${FREE_QUOTA_DEFAULTS.documentsPerDay} DOC · ${FREE_QUOTA_DEFAULTS.audioPerDay} AUD · ${FREE_QUOTA_DEFAULTS.videosPerDay} VID / UTC day`,
    highlights: [
      `${FREE_QUOTA_DEFAULTS.imagesPerDay} image, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio & ${FREE_QUOTA_DEFAULTS.documentsPerDay} document cleans/day`,
      `${FREE_QUOTA_DEFAULTS.videosPerDay} video clean/day · unlimited local browser inspection`,
      `${FREE_QUOTA_DEFAULTS.storageMb} MB workspace · auto-deleted every ${FREE_QUOTA_DEFAULTS.retentionHours}h`,
    ],
  },
  {
    id: "starter",
    name: "Starter Creator",
    badge: "Popular",
    priceMonthlyUsd: 0.96,
    priceDisplay: `$${STARTER_PLAN_DEFAULTS.priceUsdFormatted}`,
    billingCycleLabel: "/ mo",
    storageMb: STARTER_PLAN_DEFAULTS.storageMb,
    retentionLabel: `${STARTER_PLAN_DEFAULTS.retentionDays}-day archive`,
    dailyOrMonthlySummary: `${STARTER_PLAN_DEFAULTS.imagesPerMonth} IMG · ${STARTER_PLAN_DEFAULTS.videosPerMonth} VID · ${STARTER_PLAN_DEFAULTS.audioPerMonth} AUD · ${STARTER_PLAN_DEFAULTS.documentsPerMonth} DOC / mo`,
    highlights: [
      `Visible Gemini & video corner watermark remover`,
      `HD Image 2× Upscale & 4K 60fps Video Boost`,
      `${STARTER_PLAN_DEFAULTS.storageMb} MB storage · ${STARTER_PLAN_DEFAULTS.retentionDays}-day retention · REST API keys`,
    ],
  },
  {
    id: "pro",
    name: "Pro Unlimited",
    badge: "Unlimited",
    priceMonthlyUsd: 2.69,
    priceDisplay: `$${PRO_PLAN_DEFAULTS.priceUsdFormatted}`,
    billingCycleLabel: "/ mo",
    storageMb: PRO_PLAN_DEFAULTS.storageMb,
    retentionLabel: `${PRO_PLAN_DEFAULTS.retentionDays}-day archive`,
    dailyOrMonthlySummary: "Unlimited cleaning, corner delogo & 4K 60fps Boost",
    highlights: [
      `Unlimited images, videos, audio & documents`,
      `Priority queue & ${PRO_PLAN_DEFAULTS.maxUploadMb} MB single-file uploads`,
      `${PRO_PLAN_DEFAULTS.storageMb} MB storage · ${PRO_PLAN_DEFAULTS.maxBatchFiles}-file batch ZIP export`,
    ],
  },
];
