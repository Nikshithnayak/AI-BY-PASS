# Deployment Guide

## 1. Deploy on Railway (Recommended)

This repository includes `railway.toml` and `Dockerfile`, which bundle Node 22, FFmpeg/FFprobe, Sharp, and Prisma (`schema.postgres.prisma`).

1. In Railway, click **New Project -> Deploy from GitHub Repo** and select `Nikshithnayak/AI-BY-PASS`.
2. Add a PostgreSQL database in the same Railway project (**+ New -> Database -> PostgreSQL**) and ensure `DATABASE_URL` is linked to the app service.
   - `docker-entrypoint.sh` automatically runs `prisma db push` on startup to initialize tables.
3. Add persistent file storage (choose one):
   - **Option A (Cloudflare R2 / AWS S3 — recommended):**
     Set `STORAGE_DRIVER="s3"`, `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION="auto"`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`.
   - **Option B (Railway Volume):**
     Mount a Railway Volume at `/app/storage/private` (keep `STORAGE_DRIVER="local"`).
4. Recommended Railway Variables:
   - `AUTH_SECRET` — random 32+ char string
   - `STORAGE_SIGNING_SECRET` — random 32+ char string (if omitted, automatically derived from `AUTH_SECRET`)
   - `NEXT_PUBLIC_APP_URL` — your Railway domain (`https://<service>.up.railway.app`)

## 2. Cloud Run / Firebase Hosting

`Dockerfile` and `firebase.json` are ready for Cloud Run (`PORT=8080`) with optional Firebase Hosting rewrite to `ai-media-bypass` in `us-central1`.

## 3. Docker Compose (Local Postgres + MinIO S3)

```bash
docker compose up --build
```
