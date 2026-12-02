# Database Schema — AI Content Remover

Managed via Prisma ORM (`prisma/schema.prisma` for local SQLite, `prisma/schema.postgres.prisma` for PostgreSQL).

## Core Tables

- `User`: Account credentials (`scrypt` password hash), optional Google OAuth ID, email verification status.
- `Session`, `VerificationToken`, `PasswordResetToken`: Hashed single-use or expiring auth tokens.
- `Workspace` & `WorkspaceMember`: Personal workspace created automatically on registration; isolates all assets, jobs, presets, and audit logs.
- `MediaAsset`: Uploaded original image or video metadata (`sha256`, dimensions, duration, fps, codec, private `storageKey`, `thumbnailKey`).
- `MediaVersion`: Immutable processed outputs linked to `MediaAsset` and `ProcessingJob`, tracking `metadataStripped` and `provenanceStatus`.
- `ProcessingJob`: Persistent queue state (`QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`), numeric `progress` (0–100), `batchId`, and `errorMessage`.
- `ProcessingPreset`: Workspace-saved custom image/video export configurations.
- `MetadataReport`: `BEFORE` and `AFTER` inspection snapshots with risk classification (`LOW`, `MEDIUM`, `HIGH`), sensitive/AI field lists, and removed-field counts.
- `ProvenanceRecord`: C2PA inspection records (`credential_absent`, `credential_present_unverified`, `credential_present_valid`, `credential_present_invalid`) and disclosures.
- `UserSetting`: Workspace privacy defaults (`defaultStripMetadata`, `preserveColorProfile`, `retentionDays`).
- `AuditLog`: Workspace activity history (`MEDIA_UPLOADED`, `MEDIA_DELETED`, etc.).
