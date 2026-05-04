# AppDash

A personal dashboard that scans your Gmail and automatically tracks job applications using AI.

## Features

- **Gmail sync** — scans your inbox for job application emails and extracts company, role, status, and date automatically
- **Application tracker** — table with inline status updates, filters by stage, and stat cards
- **ATS Check tab** — paste your resume and a job description to get a keyword match score, see what's missing, and get improvement suggestions
- **Free mode** — all features work without an Anthropic API key using built-in rule-based extraction
- **Dark mode** — persisted to localStorage
- **Docker support** — one command to run anywhere, database persisted in a named volume

## Tech Stack

- **Next.js 14** (App Router) — full-stack framework
- **NextAuth v4** — Google OAuth with Gmail read scope
- **Prisma + SQLite** — local database, zero setup
- **Claude Haiku** (Anthropic) — classifies emails and scores ATS resume matches *(optional — falls back to rule-based extraction/scoring if no API key is set)*
- **Tailwind CSS** — styling

## Getting Started

### 1. Google Cloud setup

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a new project
2. Enable the **Gmail API**
3. Configure the **OAuth consent screen** and add the `https://www.googleapis.com/auth/gmail.readonly` scope
4. Under **Credentials**, create an **OAuth 2.0 Client ID** (Web application)
5. Add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI

### 2. Environment variables

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

| Variable | Where to get it |
|---|---|
| `GOOGLE_CLIENT_ID` | Google Cloud Console → Credentials |
| `GOOGLE_CLIENT_SECRET` | Google Cloud Console → Credentials |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) — **optional**, omit to use free rule-based extraction |
| `NEXTAUTH_SECRET` | Run: `openssl rand -base64 32` |

### 3. Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in with Google, and click **Sync Gmail**.

AppDash will scan your email (default: last year, configurable up to all time), identify job application emails, and populate your dashboard automatically. Re-syncing skips emails it has already processed.

## Running with Docker

Requires [Docker](https://docs.docker.com/engine/install/) and [Docker Compose](https://docs.docker.com/compose/install/). On Linux, make sure your user is in the `docker` group (`sudo usermod -aG docker $USER`) so you don't need `sudo`.

Make sure your `.env` file is filled in, then:

```bash
docker compose up --build
# or on older Docker installs:
docker-compose up --build
```

The app runs at [http://localhost:3000](http://localhost:3000). The SQLite database is stored in a Docker volume (`db_data`) so it persists across container restarts.

To stop:

```bash
docker compose down
```

To wipe the database and start fresh:

```bash
docker compose down -v
```
