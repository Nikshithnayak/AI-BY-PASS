# Ai Media Bypass

Desktop-style media inspection, metadata scrubbing, image optimization, and FFmpeg video transcoding workbench.

## Workbench & Views

- `/` (**Workbench**): Drop images or videos directly onto the canvas. Inspect EXIF, GPS, IPTC, XMP, PNG chunks (`tEXt`/`zTXt`/`iTXt`/`eXIf`/`caBX`), JPEG markers, MP4/MOV atoms, and C2PA manifests; scrub metadata losslessly or via clean re-encode; export via Sharp (WebP, JPEG, PNG, AVIF) or FFmpeg (MP4, MOV, WebM); and compare Before/After directly on the interactive split canvas.
- `/library` (**Archive**): Filterable media table with batch preset execution and ZIP export.
- `/jobs` (**Queue**): Live processing progress, cancellation, retries, and direct downloads.
- `/settings` (**Settings**): Privacy defaults, storage diagnostics, and workspace media cleanup.

## Quick Start

```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:push
pnpm dev
```

Open `http://localhost:3000`.

## Checks

```bash
pnpm typecheck
pnpm test
pnpm build
```
