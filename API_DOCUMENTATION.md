# API Documentation (`/api/v1`)

Versioned API routes powering the AI Content Remover Workbench. Standard error format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description"
  }
}
```

## Endpoints

### System
- `GET /api/v1/health` — Database, storage driver, and FFmpeg/FFprobe availability.

### Uploads & Media
- `POST /api/v1/uploads/presign` — `{ filename, contentType, sizeBytes }`
- `PUT /api/v1/uploads/direct/[token]` — Signed local upload target
- `POST /api/v1/uploads/complete` — `{ storageKey, originalName }`
- `GET /api/v1/media` — Query params: `q`, `mediaType`, `sort`, `page`, `limit`
- `GET /api/v1/media/[id]` — Asset details, versions, metadata reports, provenance, jobs
- `DELETE /api/v1/media/[id]` — Deletes asset, versions, thumbnails, and DB records
- `GET /api/v1/media/[id]/file?versionId=...` — Streaming preview (supports HTTP `Range`)
- `GET /api/v1/media/[id]/thumbnail?versionId=...` — WebP thumbnail
- `GET /api/v1/media/[id]/download?versionId=...` — Attachment download or S3 presigned redirect

### Metadata, Processing & Batch
- `GET /api/v1/media/[id]/metadata?versionId=...` — Before/after metadata reports, diff, and C2PA provenance
- `POST /api/v1/media/[id]/metadata/scrub` — Consent-gated metadata scrub job
- `POST /api/v1/image/process` — `{ assetId, params }`
- `POST /api/v1/video/process` — `{ assetId, params }`
- `POST /api/v1/batch/process` — `{ assetIds, mediaType, params }`
- `POST /api/v1/batch/export-zip` — `{ assetIds, preferProcessed }` (streams ZIP)

### Jobs, Presets & Settings
- `GET /api/v1/jobs` | `GET /api/v1/jobs/[id]` | `POST /api/v1/jobs/[id]/cancel` | `POST /api/v1/jobs/[id]/retry`
- `GET /api/v1/presets` | `POST /api/v1/presets` | `DELETE /api/v1/presets/[id]`
- `GET /api/v1/settings` | `PATCH /api/v1/settings` | `DELETE /api/v1/settings` (clear workspace media)
