# Architecture Overview — AI Content Remover

## 1. System Boundary & Data Flow

AI Content Remover is implemented as a unified full-stack Next.js (App Router + TypeScript) application backed by Prisma ORM, private object storage, Sharp image processing, and parameterized FFmpeg/FFprobe video processing.

```mermaid
flowchart TB
  Browser["Next.js App Router UI"] --> AuthGuard["Server Page Guard & API Auth"]
  AuthGuard --> Session["JWT Cookie + DB Session Verification"]
  AuthGuard --> MediaAPI["/api/v1/* Route Handlers"]
  MediaAPI --> Storage["StorageProvider (Local Private FS / S3 / R2)"]
  MediaAPI --> Prisma[("Prisma ORM (SQLite local / PostgreSQL prod)")]
  MediaAPI --> Runner["Persistent Job Runner (Concurrency-Bounded)"]
  Runner --> Sharp["Image Engine (Sharp + Lossless Chunk Scrubber)"]
  Runner --> FFmpeg["Video Engine (FFmpeg + FFprobe)"]
  Runner --> Meta["Metadata & C2PA Engine (exifr + Binary Parsers)"]
```

## 2. Workspace Isolation & Security

- Every user gets a personal `Workspace` and `WorkspaceMember(OWNER)` record upon registration.
- Every media query, upload presign/complete, streaming preview, download, job, preset, and delete validates `workspaceId` server-side.
- Private files are never stored in `public/`. Local storage uses `./storage/private` with HMAC-SHA256 signed upload/download tokens; S3/R2 uses AWS SDK presigned URLs.
- Uploaded media is validated against binary magic bytes (`detectMediaSignature`), not file extension or `Content-Type` header alone.
- Video commands run with `child_process.spawn(..., { shell: false })` and strictly Zod-validated arguments.

## 3. Metadata Privacy vs. Provenance Verification

- **Before** inspection executes automatically on upload completion (`MetadataReport` phase `BEFORE` + `ProvenanceRecord`).
- **After** inspection executes on every processed `MediaVersion` (`MetadataReport` phase `AFTER`), computing removed fields and byte deltas via `diffMetadataInspections`.
- C2PA Content Credentials detection distinguishes `credential_absent`, `credential_present_unverified`, and `credential_present_invalid`, and enforces explicit consent before running destructive or metadata-stripping exports.
