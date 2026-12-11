# FinanceFlow

FinanceFlow is a personal finance dashboard for tracking income and expenses, managing budgets and upcoming bills, and building savings goals. Supabase provides authentication and PostgreSQL storage. An optional Express API provides Gemini-powered transaction analysis.

## What it does

- Records and filters income and expense transactions.
- Summarizes monthly income, expenses, goal contributions, and available balance.
- Tracks category budgets and spending.
- Manages bills, highlights unpaid bills that are due within four days or overdue, and lets users mark bills as paid.
- Tracks savings goals over time. Goal contributions reduce the available balance and are included in the month they were made.
- Provides optional Gemini analysis for saved transactions.

FinanceFlow records bill payment status; it does not transfer money or pay bills through a bank.

## Technology

- Frontend: multi-page HTML, CSS, and JavaScript built with Vite.
- Authentication and database: Supabase Auth and PostgreSQL with row-level security.
- Optional AI API: Express and Google Gemini.
- Tests: Node.js built-in test runner.

## Project structure

- `src/` — HTML pages and browser code.
- `src/assets/scripts/` — authentication, data access, dashboard behavior, and shared finance utilities.
- `src/assets/styles/` — page styles and shared styles.
- `server.js` — Express API and production static-file server.
- `supabase/migrations/` — database schema and validation migrations.
- `tests/` — automated unit and HTTP integration tests.
- `dist/` — generated production build; do not edit by hand.

## Requirements

- Node.js 20.19+ or 22.12+.
- A Supabase project.
- A Gemini API key only if you want to use AI transaction analysis.

## For people using the deployed app

The setup steps below are for the project owner or developer, not for each user. After the app is deployed and connected to Supabase, users only need to open its URL and sign up or log in. They do not need to install Node.js, create a `.env` file, run database migrations, or start the development servers. If email confirmation is enabled, new users will also need to confirm their email.

## Run locally

Follow this section only when developing or running FinanceFlow on your own computer.

### 1. Configure Supabase

Create a Supabase project. In its SQL Editor, run these migrations in order:

1. `supabase/migrations/20261210000000_initial_schema.sql`
2. `supabase/migrations/20261210000001_goal_contributions.sql`
3. `supabase/migrations/20261211000000_validate_goal_savings.sql`

If the first two migrations are already installed, run only the validation migration.

In Supabase Authentication → URL Configuration:

- Set the local Site URL to `http://localhost:5173/`.
- Add `http://localhost:5173/**` to the allowed redirect URLs.

### 2. Set environment variables

From the project root, copy the example file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with values from your Supabase project:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-publishable-or-anon-key
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
PORT=3000
```

The `VITE_*` values are used by the browser. The server-side Supabase values are used to verify API requests. `GEMINI_API_KEY` is optional; without it, the finance features work but AI analysis is unavailable. Never put a Supabase `service_role` key in this app or in a `VITE_*` variable.

Do not commit `.env`; `.env.example` is safe to share.

### 3. Install dependencies

```bash
npm ci
```

### 4. Start the app

Open two terminals in the project root.

**Terminal 1 — Express API:**

```bash
npm start
```

**Terminal 2 — Vite frontend:**

```bash
npm run dev
```

Open the URL Vite prints, normally `http://localhost:5173/`. The root page redirects to the FinanceFlow homepage. Vite proxies `/api/*` requests to the local Express server on port 3000.

## Test and build

```bash
npm test
npm run build
```

To run the built site locally instead of Vite, first build it, then start Express:

```bash
npm run build
npm start
```

Open `http://localhost:3000/`. Express serves the generated `dist/` files and the `/api/*` endpoints.

## Deployment notes

Set the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` variables in the build environment. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and (optionally) `GEMINI_API_KEY` in the server runtime environment. For production, add the deployed domain and reset-password URL to Supabase Auth’s allowed URLs.

**Vercel:** This repository currently uses Express in `server.js` for `/api/analyze-transactions`. Deploying only the Vite `dist/` output will not run that Express endpoint, so Gemini analysis will not work until the endpoint is moved to a Vercel Function (for example, `api/analyze-transactions.js`) or the Express API is hosted separately. The app is a multi-page Vite site; do not add a catch-all SPA rewrite.

Before a production launch, test email confirmation and password reset, confirm data isolation with two accounts, and verify database operations persist after refresh. Enable HTTPS and backups, and publish an appropriate privacy notice.

## Existing browser data

Older FinanceFlow versions stored accounts and finance records in browser storage. This version does not automatically import or delete that data. Any records that need to be retained require a reviewed, one-time migration into the correct authenticated Supabase account.
