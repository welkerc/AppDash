# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build
npm run db:push      # Apply Prisma schema changes to SQLite
npm run db:studio    # Open Prisma Studio to inspect the DB
npx prisma generate  # Regenerate Prisma client after schema changes

docker compose up --build   # Build and run in Docker (database persisted in db_data volume)
docker compose down         # Stop
docker compose down -v      # Stop and delete the database volume
# Use docker-compose (hyphen) if the above fails — older Docker installs use V1
```

## Environment setup

Copy `.env.example` to `.env` and fill in all values before running:
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Google Cloud OAuth 2.0 credentials with Gmail API enabled and `gmail.readonly` scope on the consent screen. Authorized redirect URI must include `http://localhost:3000/api/auth/callback/google`.
- `ANTHROPIC_API_KEY` — optional; if omitted, `lib/extractor-rules.ts` is used instead (free rule-based extraction)
- `NEXTAUTH_SECRET` — generate with `openssl rand -base64 32`

## Architecture

**Stack:** Next.js 14 (App Router), NextAuth v4, Prisma + SQLite, Claude Haiku via Anthropic SDK, Tailwind CSS.

**Data flow:**
1. User signs in via Google OAuth (NextAuth requests `gmail.readonly` scope + offline access)
2. Google access/refresh tokens are stored in the `Account` table by `@next-auth/prisma-adapter`
3. `POST /api/sync` — searches Gmail for job-related emails, skips any `emailId` already in the DB, calls Claude Haiku with prompt caching to classify and extract structured data, saves results to `Application` table
4. `GET /api/applications` — returns all applications for the session user
5. `PATCH /api/applications/[id]` — inline status update from the dashboard table
6. `DELETE /api/applications/[id]` — row removal

**Key files:**
- `lib/gmail.ts` — Gmail API client (fetches token from DB, handles refresh via `oauth2Client.on('tokens')`)
- `lib/claude.ts` — Claude Haiku call with cached system prompt; returns structured `ApplicationData` or `null`
- `lib/auth.ts` — NextAuth config; the `session` callback adds `user.id` to the session object
- `app/page.tsx` — server component; passes initial data to `<Dashboard>` client component
- `components/Dashboard.tsx` — all interactive UI: sync button, status select, delete, stat card filters

**Gmail search query** is intentionally broad (subject keywords); Claude does the real filtering. Emails already in the DB (by `emailId`) are skipped on re-sync so no duplicates are created.

**Prompt caching:** The Claude system prompt uses `cache_control: { type: 'ephemeral' }` to cache across the many per-email calls during a sync run.
