# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app

# Install FFmpeg (includes ffprobe) and OpenSSL (needed by Prisma engines)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    openssl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install

FROM base AS builder
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Use PostgreSQL schema inside production Docker builds
ARG DB_PROVIDER=postgresql
ARG NEXT_PUBLIC_APP_URL=https://www.aicontentremover.in
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
RUN if [ "$DB_PROVIDER" = "postgresql" ]; then cp prisma/schema.postgres.prisma prisma/schema.prisma; fi
RUN npx prisma generate
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_STANDALONE=1
RUN pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV HOSTNAME="0.0.0.0"

# Install Prisma CLI for runtime schema sync on first deploy
RUN npm install -g prisma@6.19.3 --no-audit --no-fund

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
RUN mkdir -p /app/storage/private && chown -R nextjs:nodejs /app/storage

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/docker-entrypoint.sh ./docker-entrypoint.sh

RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh && chown -R nextjs:nodejs /app/prisma

USER nextjs
EXPOSE 8080

CMD ["/app/docker-entrypoint.sh"]
