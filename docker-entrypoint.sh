#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "Applying Prisma schema to database..."
  prisma db push --schema=/app/prisma/schema.prisma --skip-generate
else
  echo "WARNING: DATABASE_URL is not set. Attach a PostgreSQL database on Railway."
fi

exec node server.js
