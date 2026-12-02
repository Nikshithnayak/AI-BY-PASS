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
5. YouPI-PG Self-Hosted UPI Billing Variables (optional, enables `/billing` Pro UPI upgrades):
   - Local YouPI-PG checkout repository is installed in `./youpi-pg` (`cd youpi-pg && npm run db:setup && YOUPI_ALLOW_LOCALHOST_MODE=true YOUPI_MODE=localhost npm start`) or can be hosted separately.
   - `YOUPI_API_URL` — base URL of your YouPI-PG `payment-api` (e.g., `http://localhost:6100` or your hosted gateway URL)
   - `YOUPI_CHECKOUT_URL` — optional public checkout portal URL if separate from `YOUPI_API_URL` (e.g., `http://localhost:7000`)
   - `YOUPI_MERCHANT_ID` — YouPI-PG merchant UUID (default seeded merchant: `00000000-0000-0000-0000-000000000001`)
   - `YOUPI_MERCHANT_KEY` — YouPI-PG server-side merchant API key (`X-Merchant-Key`)
   - `YOUPI_WEBHOOK_SECRET` — YouPI-PG merchant webhook signing secret (set webhook URL on YouPI-PG to `<NEXT_PUBLIC_APP_URL>/api/v1/billing/webhooks/youpi`)
   - `YOUPI_PAYMENT_METHOD` — `UPI` (default, requires live observer) or `MANUAL_UPI`
   - `YOUPI_CURRENCY` / `YOUPI_AMOUNT` — defaults to `INR` / `85.00` (~$1/mo)
   - `YOUPI_ACCEPT_OBSERVED_SUCCESS` — set `true` if observer SMS/Gmail `OBSERVED_SUCCESS` alerts should auto-unlock Pro immediately (default `false` requires `RECONCILED` or `SUCCESS`)

## 2. Cloud Run / Firebase Hosting

`Dockerfile` and `firebase.json` are ready for Cloud Run (`PORT=8080`) with optional Firebase Hosting rewrite to `ai-content-remover` in `us-central1`.

## 3. Docker Compose (Local Postgres + MinIO S3)

```bash
docker compose up --build
```
