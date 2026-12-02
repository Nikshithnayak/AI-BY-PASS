# Security Architecture — AI Content Remover

## Implemented Controls

1. **Authentication & Sessions**:
   - Passwords hashed with `node:crypto.scrypt` using per-user 16-byte random salts and `timingSafeEqual` verification.
   - Sessions stored in the database (`Session` table) and delivered via signed `HttpOnly`, `SameSite=Lax` JWT cookies (`jose`).
   - Password resets revoke all active user sessions.

2. **Workspace Authorization**:
   - Every user is assigned a personal workspace (`Workspace` + `WorkspaceMember(OWNER)`).
   - Every `/api/v1/*` media, metadata, job, preset, download, and upload completion route filters queries by `ctx.workspace.id`.

3. **Upload & Storage Security**:
   - Uploaded files are stored outside `public/` in private storage (`./storage/private` locally or private S3/R2 buckets).
   - Storage keys are validated via `assertSafeStorageKey` to reject path traversal (`..`), leading slashes, drive prefixes, and null bytes.
   - Uploaded content is verified with binary magic-byte inspection (`detectMediaSignature`), not file extension or MIME header alone. Invalid uploads are deleted immediately.
   - Downloads stream with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store` (or S3 time-limited presigned URLs).

4. **Command Execution Safety**:
   - `ffmpeg` and `ffprobe` run strictly via `child_process.spawn(..., { shell: false })` with Zod-validated integers, allowlisted codecs/containers, and fixed process timeouts.
