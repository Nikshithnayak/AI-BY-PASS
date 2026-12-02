# AI Content Remover — Product & Engineering Plan

> Master technical specification and living progress tracker for **AI Content Remover**.

---

## A. Product Definition

### Overview
**AI Content Remover** is a creator-focused media preparation, optimization, metadata privacy, and provenance inspection platform for AI-generated and digital images, videos, audio, and documents.

### Problem Statement
Creators working with AI-generated media (Midjourney, Stable Diffusion, ComfyUI, Runway, Sora, Veo, Flux, etc.) and camera assets routinely have to juggle 4–6 disconnected tools to:
1. Inspect what hidden metadata, GPS coordinates, prompts, workflows, or Content Credentials are embedded in files.
2. Selectively strip personal or workflow metadata with a verified before/after audit.
3. Resize, compress, enhance, and convert images and videos to platform-specific aspect ratios and codecs.
4. Organize original vs. processed exports, batch-process assets, and download clean deliverables.

### Product Boundaries (Honest & Compliant)
- **Transparency over deception**: The platform **does not** claim to defeat Instagram, TikTok, Facebook, or YouTube neural AI-content classifiers, nor does it forge camera maker tags or fabricate cryptographic C2PA signatures.
- **Separation of privacy & authenticity**: Removing personal EXIF/GPS/prompt metadata is strictly distinct from provenance verification. Missing C2PA credentials are never presented as proof of human capture.
- **Explicit disclosure**: Whenever an image or video transform drops an existing C2PA manifest (because pixel/codec changes invalidate cryptographic assertions), the UI explicitly discloses that limitation before processing and records the post-export provenance status.

---

## B. Local Environment & Workspace Audit

Inspected workspace and system toolchain on `2026-11-29`:

| Item | Observed Status | Notes |
|---|---|---|
| Project Workspace | Initial setup | Initialized Next.js + Prisma + Sharp + FFmpeg stack |
| Node.js | `v26.7.0` | Installed at `D:\Program Files\nodejs\node.exe` |
| pnpm | `10.33.0` | Installed at `C:\Users\niksh\AppData\Roaming\npm\pnpm.ps1` |
| Python / uv | `3.14.6` / `uv` | Installed locally |
| Git | Installed | `D:\mingit\cmd\git.exe` |
| FFmpeg & FFprobe | `9.0.2-full_build` | `libx264`, `libx265`, `libvpx-vp9`, `libaom-av1`, `aac`, `libopus` available |
| Docker / Postgres / Redis / ExifTool / ImageMagick | Not installed locally | Architecture must run locally without requiring external daemons, while supporting Docker/Postgres/S3 in production |

---

## C. Technical Architecture

### Chosen Stack
- **Full-Stack Framework**: Next.js (App Router, React, TypeScript)
- **Styling & UI**: Tailwind CSS, Lucide icons, custom dark-first studio design system (`unslop-web-craft` + `production-web-uiux` principles)
- **Validation**: Zod (shared client & server schemas)
- **ORM & Database**: Prisma ORM — local SQLite (`file:./dev.db`) out of the box, with drop-in `prisma/schema.postgres.prisma` for managed PostgreSQL (Cloud SQL / Neon / Supabase)
- **Storage Abstraction (`StorageProvider`)**:
  - `LocalStorageProvider`: private filesystem storage (`./storage/private`) served exclusively via authenticated routes or HMAC-SHA256 time-limited signed URLs
  - `S3StorageProvider`: AWS S3 / Cloudflare R2 via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` when `STORAGE_DRIVER=s3`
- **Authentication**:
  - Email + password (`node:crypto` `scrypt` hashing + per-user random salt)
  - Database-backed sessions + signed `HttpOnly` JWT cookies (`jose`)
  - Google OAuth 2.0 (Authorization Code + PKCE/state verification, enabled when `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` are configured)
  - Password recovery & email verification token flows
- **Image Engine (`sharp`)**:
  - Magic-byte verification, JPEG/PNG/WebP/AVIF encoding, resizing, social aspect presets, unsharp/contrast/brightness/saturation/denoise controls, ICC sRGB handling, thumbnail generation
- **Video Engine (`ffmpeg` / `ffprobe`)**:
  - Parameterized `spawn(..., { shell: false })` only — zero arbitrary command injection
  - Real-time `-progress pipe:1` progress tracking in DB, process cancellation via `AbortController`, H.264/HEVC/VP9 encoding, MP4/MOV/WebM containers, aspect ratio pad/crop, audio retain/re-encode/strip, thumbnail extraction, output verification via `ffprobe`
- **Metadata & Provenance Engine**:
  - `exifr` + custom binary parsers for PNG (`tEXt`, `zTXt`, `iTXt`, `eXIf`, `caBX`), JPEG (`APP0`–`APP15`, `COM`, `XMP`, `APP11` JUMBF), WebP (`RIFF` chunks), and MP4/MOV (`ffprobe` + ISO BMFF `udta`/`meta`/`ilst`/`uuid`/`jumb` atoms)
  - C2PA Content Credentials inspection classifying status into: `credential_absent`, `credential_present_unverified`, `credential_present_valid`, `credential_present_invalid`, `verification_unavailable`
  - Consent-gated personal & generator metadata stripping with real **Before vs. After** verification report
- **Background Job Runner**:
  - In-process bounded concurrency worker queue backed by persistent `ProcessingJob` rows in DB (auto-recovers stalled jobs on restart; cleanly extractable to external worker container via `Dockerfile.worker` / Cloud Run Jobs)

```mermaid
flowchart LR
  UI["Next.js App UI"] --> API["/api/v1/* Route Handlers"]
  API --> Auth["Auth & Workspace Guard"]
  API --> DB[("Prisma DB: SQLite / Postgres")]
  API --> Storage["StorageProvider: Local Private / S3 / R2"]
  API --> Queue["Persistent Job Runner"]
  Queue --> ImgEng["Image Engine (Sharp)"]
  Queue --> VidEng["Video Engine (FFmpeg / FFprobe)"]
  Queue --> MetaEng["Metadata & C2PA Engine"]
  ImgEng --> Storage
  VidEng --> Storage
  MetaEng --> DB
```

---

## D. Database Design (Core Entities)

1. `User` — id, email, name, passwordHash, emailVerifiedAt, googleId, role, createdAt, updatedAt
2. `Session` — id, userId, tokenHash, userAgent, ipAddress, expiresAt, createdAt
3. `VerificationToken` & `PasswordResetToken` — secure hashed single-use tokens with expiry
4. `Workspace` — id, name, slug, ownerId, storageQuotaBytes, createdAt, updatedAt
5. `WorkspaceMember` — id, workspaceId, userId, role (`OWNER`, `ADMIN`, `MEMBER`)
6. `MediaAsset` — id, workspaceId, uploadedById, originalFilename, mediaType (`IMAGE` | `VIDEO`), mimeType, sizeBytes, sha256, width, height, durationSeconds, fps, codec, storageKey, thumbnailKey, status, createdAt, updatedAt
7. `MediaVersion` — id, assetId, jobId, versionNumber, label, mimeType, sizeBytes, width, height, durationSeconds, storageKey, metadataStripped, provenanceStatus, settingsJson, createdAt
8. `ProcessingJob` — id, workspaceId, assetId, createdById, jobType, status (`QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`), progress (`0–100`), statusDetail, paramsJson, resultVersionId, errorMessage, batchId, startedAt, completedAt, createdAt, updatedAt
9. `ProcessingPreset` — id, workspaceId, name, mediaType, platformKey, configJson, isSystem, createdAt
10. `MetadataReport` — id, assetId, versionId, phase (`BEFORE` | `AFTER`), summaryJson, rawMetadataJson, sensitiveFieldsJson, aiTagsJson, riskLevel, byteDelta, createdAt
11. `ProvenanceRecord` — id, assetId, versionId, status, generatorDetected, manifestPresent, assertionsJson, disclosuresJson, checkedAt
12. `UserSetting` — id, userId, defaultStripMetadata, preserveColorProfile, retentionDays, theme, updatedAt
13. `AuditLog` — id, workspaceId, userId, action, targetType, targetId, detailJson, createdAt

---

## E. API Design (`/api/v1/*`)

- `GET /api/v1/health` — DB, storage, and FFmpeg/FFprobe availability check
- `POST /api/v1/uploads/presign` | `PUT /api/v1/uploads/direct/[token]` | `POST /api/v1/uploads/complete`
- `GET /api/v1/media` | `GET /api/v1/media/[id]` | `DELETE /api/v1/media/[id]`
- `GET /api/v1/media/[id]/file` (Range streaming) | `GET /api/v1/media/[id]/download` | `GET /api/v1/media/[id]/thumbnail`
- `GET /api/v1/media/[id]/metadata` | `POST /api/v1/media/[id]/metadata/scrub`
- `POST /api/v1/image/process` | `POST /api/v1/video/process` | `POST /api/v1/batch/process` | `POST /api/v1/batch/export-zip`
- `GET /api/v1/jobs` | `GET /api/v1/jobs/[id]` | `POST /api/v1/jobs/[id]/cancel` | `POST /api/v1/jobs/[id]/retry`
- `GET /api/v1/presets` | `POST /api/v1/presets` | `DELETE /api/v1/presets/[id]`
- `GET /api/v1/settings` | `PATCH /api/v1/settings` | `DELETE /api/v1/settings`

---

## F. Progress Tracking Checklist

- [x] Stage Zero: Local environment & workspace audit
- [x] Stage One: Create `PROJECT_PLAN.md`
- [x] Phase 1: Architecture foundation (Next.js, Tailwind, Prisma, StorageProvider, Health)
- [x] Phase 2: Open local studio workspace (auth removed for frictionless workbench access; DB schema retains workspace boundary)
- [x] Phase 3: Secure upload center & media archive
- [x] Phase 4: Real Metadata & C2PA provenance engine
- [x] Phase 5: Real Image Studio (`sharp`)
- [x] Phase 6: Real Video Studio (`ffmpeg` / `ffprobe` + live progress/cancel)
- [x] Phase 7: Batch processing, presets & ZIP export center
- [x] Phase 8: Stitch-designed Swiss Daylight UI across `/`, `/library`, `/jobs`, and `/settings`
- [x] Phase 9: Security, real-media automated tests, live E2E HTTP & Playwright Chromium QA
- [x] Phase 10: Documentation & Cloud Run / Spacefast / Firebase deployment packaging
