# Contributing to AI Content Remover

## Local Development Workflow

1. Install Node.js 22+, pnpm 10+, and FFmpeg/FFprobe.
2. Copy `.env.example` to `.env` and initialize the database:
   ```bash
   pnpm install
   pnpm db:generate
   pnpm db:push
   ```
3. Run the development server:
   ```bash
   pnpm dev
   ```

## Quality Checks

Run these before committing any changes:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Database Schema Changes

Update both `prisma/schema.prisma` (SQLite local) and `prisma/schema.postgres.prisma` (PostgreSQL production) whenever models change so local and cloud builds stay synchronized.
