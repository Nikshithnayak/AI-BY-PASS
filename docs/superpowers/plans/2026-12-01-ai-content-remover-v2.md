# AI Content Remover v2 Implementation Plan

> **For agentic workers:** Implemented cleanly by feature slice with TDD verification at every step (`pnpm typecheck && pnpm build && pnpm test`).

**Goal:** Rebrand cleanly to **AI Content Remover**, fix URL bar / Google Search favicon & verification metadata, separate studio modes (`Images`, `Videos & Reels`, `Music & Voice`, `Docs & PPTX`), add real Gemini/Image & Video Watermark Removal + Reels H.264/HEVC SEI bitstream cleanup, and launch 3-tier `Free ($0)` / `Starter (₹89 · ~$0.96)` / `Pro Unlimited (₹249 · ~$2.69)` plans on YouPI-PG.

## Tasks
1. **Logo & Favicon Assets + Brand Rename (`AI Content Remover`)**
   - Generate `public/logo.jpg`, `public/logo.png`, `public/logo-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `public/favicon.ico`, and update `src/app/icon.png` + `src/app/layout.tsx` metadata (`verification.google` + static icons).
   - Rename remaining `"Ai Media Bypass"` references across SEO, legal, emails, headers, and guides to `"AI Content Remover"`.
2. **Prisma Schema & 3-Tier Billing Engine (`FREE` / `STARTER` / `PRO`)**
   - Add `MonthlyQuotaUsage` in `prisma/schema.prisma` and `prisma/schema.postgres.prisma`.
   - Extend `quota.ts`, `providers.ts`, `archive-cleanup.ts`, `checkout/route.ts`, `webhooks/youpi/route.ts`, `youpi/confirm/route.ts`, and gate `/enhance`, `/video-enhance`, and `/watermark` so Free tier excludes AI Enhance and Visible Watermark Removal while Starter (`₹89` / `$0.96`: 20 images + 10 videos + 20 music/voice + 20 docs + 150 MB) and Pro (`₹249` / `$2.69`: Unlimited + 250 MB) unlock them.
3. **Visible Watermark Remover (Image + Video `delogo`) & Deep Reels Cleaner**
   - Implement harmonic perimeter-seeded watermark removal (`removeImageWatermarkBuffer`) in `src/lib/media/image-processor.ts` + `src/app/api/v1/media/[id]/watermark/route.ts`.
   - Upgrade `video-processor.ts` to strip H.264/HEVC SEI NAL units on re-encoded streams too (`filter_units`), apply `delogo` corner/custom boxes, and disrupt micro-grain/audio signatures for Reels/Shorts workflows.
4. **Dedicated Studio Mode Selector UI & Billing UI**
   - Replace `Sample Pipeline Inspector` in `Workbench.tsx` with dedicated `Images`, `Videos & Reels`, `Music & Voice`, and `Docs & PPTX` tabs, interactive watermark box selector controls, and clean Before/After visual showcase slot ready for user's real assets.
   - Update `src/app/billing/page.tsx` with 3-tier INR/USD cards & YouPI-PG checkout per plan.
5. **Verification & Deploy**
   - Extend unit/integration tests (`tests/quota-and-billing.test.ts`, `tests/image-and-metadata.test.ts`, `tests/video-processing.test.ts`) + run `pnpm db:generate && pnpm db:push && pnpm typecheck && pnpm build && pnpm test`, push to GitHub `main`, and verify live Railway deploy + GoDaddy DNS instructions.
