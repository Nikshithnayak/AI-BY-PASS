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


## Option 2 (Free $0): Render Free Web Service + Neon Free Postgres

Run the Dockerized Next.js + FFmpeg app on **Render Free** (`$0`, `512 MB RAM`, custom domains supported) backed by **Neon Free PostgreSQL** (`$0`, `500 MB`, no credit card required).

### 1. Create a Neon Free Database
1. Sign in at `https://neon.com` and create a Postgres project (`500 MB` free storage).
2. Open **Connection Details**, switch **Connection pooling** OFF (or copy the **Direct** connection string without `-pooler` in the host, ending in `?sslmode=require`). Using the direct URL ensures `prisma db push` in `docker-entrypoint.sh` acquires schema locks reliably.

### 2. Copy Existing Secrets from Railway (Before Deleting Railway)
If migrating off an existing Railway `AI-BY-PASS` service, inspect its variables via Railway Dashboard or `railway variable list --service AI-BY-PASS` and save:
- `STRIPE_SECRET_KEY`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_STARTER_PRICE_ID`
- `STRIPE_PRO_PRICE_ID`

(`render.yaml` auto-generates fresh `AUTH_SECRET` and `STORAGE_SIGNING_SECRET` values with `generateValue: true`, or you can paste the previous values.)

### 3. Deploy with `render.yaml` Blueprint
1. Push this repository to GitHub (`main`).
2. In Render Dashboard -> **New -> Blueprint**, connect the repo; Render detects `render.yaml` (`runtime: docker`, `plan: free`, `healthCheckPath: /api/v1/health`).
3. Paste `DATABASE_URL` (Neon Direct connection string) and your `STRIPE_*` keys when prompted.
4. Once `prisma db push` finishes on first boot, optionally set `SKIP_DB_PUSH=true` in Render Environment Variables to speed up future cold wakes.

### 4. Point Cloudflare DNS & Custom Domain
1. In Render Service -> **Settings -> Custom Domains**, add `www.aicontentremover.in` (and `aicontentremover.in` if needed) and note the `<service>.onrender.com` target.
2. In Cloudflare DNS for `aicontentremover.in`, update the `www` record to `CNAME` -> `<service>.onrender.com` and ensure **SSL/TLS** is set to **Full (strict)**.
3. Verify `https://www.aicontentremover.in/api/v1/health` returns `HTTP 200` (`"status":"ok"`), and confirm Stripe webhooks point to `https://www.aicontentremover.in/api/v1/billing/webhooks/stripe`.
4. Only delete the old Railway project **after** confirming Render + Neon + custom domain health (deleting Railway permanently removes its offline database and file volumes).

### Free-Tier Resource Notes
- **Memory (`512 MB` max):** `render.yaml` sets `NODE_OPTIONS=--max-old-space-size=320` and `WORKER_CONCURRENCY=1` to leave headroom for `ffmpeg` inside the `512 MB` container.
- **Idle Sleep & Storage:** Render Free spins down after `15` minutes without traffic (`~30-60s` wake delay) and uses ephemeral storage (`LOCAL_STORAGE_DIR=/tmp/acr-storage`), so processed downloads reset after spin-down or redeploy. Switch `STORAGE_DRIVER="s3"` with a free Cloudflare R2 bucket (`10 GB/mo`) if persistent archive downloads are needed.
