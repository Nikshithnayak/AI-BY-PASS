#!/bin/sh
set -e

STORAGE_DIR="${LOCAL_STORAGE_DIR:-/app/storage/private}"
mkdir -p "$STORAGE_DIR" 2>/dev/null || true

if [ -n "$DATABASE_URL" ]; then
  if [ "$SKIP_DB_PUSH" = "true" ]; then
    echo "Skipping Prisma schema push (SKIP_DB_PUSH=true)."
  else
    echo "Applying Prisma schema to database..."
    attempt=1
    max_attempts=5
    until prisma db push --schema=/app/prisma/schema.prisma --skip-generate; do
      if [ "$attempt" -ge "$max_attempts" ]; then
        echo "ERROR: prisma db push failed after $max_attempts attempts."
        exit 1
      fi
      echo "Database not ready (attempt $attempt/$max_attempts); retrying in 2s..."
      attempt=$((attempt + 1))
      sleep 2
    done
  fi
else
  echo "WARNING: DATABASE_URL is not set. Attach a PostgreSQL database (Neon/Render/Railway)."
fi

exec node server.js
