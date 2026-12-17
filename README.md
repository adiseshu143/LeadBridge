# LeadBridge — International Buyer Discovery and Export Management Platform

LeadBridge is a full-stack B2B SaaS CRM and export management application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Drizzle ORM**, **Neon PostgreSQL**, and **Auth.js**. It helps recruitment agencies, staffing companies, and business development teams discover, collect, verify, organize, and export international buyer information.

---

## Key Features

- **Authentication & User Data Isolation**: Credentials-based registration and login via Auth.js (`bcryptjs` password hashing, HTTP-only session cookies). Every buyer record, saved list, import, export, and activity log is strictly scoped to the authenticated user.
- **Analytics Dashboard**: Real-time PostgreSQL KPIs (`Total Buyers`, `Total Companies`, `Countries Covered`, `Verified Buyers`, `Pending Verification`, `Added This Month`) and Recharts visualizations (Buyers by Country bar chart, Industry donut chart, Acquisition Trend line chart, Verification Status donut chart).
- **Buyer Discovery**:
  - **API Discovery**: Modular provider architecture (`src/lib/providers/`) supporting Hunter.io Domain Search v2 and Apollo.io People Search v1 with server-side API key protection, timeouts, rate-limit handling, and duplicate checks.
  - **Manual Discovery**: Compliant query builder for public business research (`Google Search` launcher, query copy, quick research notes capture).
- **Full Buyer CRM**: Multi-section buyer entry form, TanStack Table data grid with debounced search, multi-country filtering, industry/status/date filters, server-side pagination, column visibility toggles, bulk status update, bulk delete, quick detail drawer, and full profile/edit view.
- **Excel & CSV Import**: Drag-and-drop `.xlsx` / `.csv` upload (up to 4 MB / 5,000 rows), downloadable templates, interactive column mapping, 10-row preview, row-level Zod validation, 3-tier duplicate detection (`Skip`, `Update Existing`, `Review Manually`), and downloadable error report CSV.
- **Formatted Export**: Export all, filtered, selected, verified, saved list, or date-range buyers to **Excel (`.xlsx`)** (frozen header, styled headers, autofilter, text phone formatting, optional per-country worksheets), **CSV (`.csv`)**, and **JSON (`.json`)** with spreadsheet formula-injection protection.
- **Saved Lists, Activity History & Settings**: Segment buyers without deleting records when lists are removed, inspect full audit logs, and configure workspace defaults and password changes.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your values:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `DATABASE_URL` — Neon PostgreSQL or local PostgreSQL connection string (`postgresql://...`)
   - `AUTH_SECRET` — Random 32+ byte secret (`openssl rand -base64 32`)
   - `AUTH_URL` — `http://localhost:3000` (or your deployed Vercel URL)

   Optional API discovery provider variables (never expose via `NEXT_PUBLIC_`):
   - `HUNTER_API_KEY` — Server-side Hunter.io API key for Domain Search v2
   - `APOLLO_API_KEY` — Server-side Apollo.io API key for People Search v1

   Optional local-only demo mode (non-production, when `DATABASE_URL` is unset):
   - `LEADBRIDGE_DEMO_MODE=true` — Enables a password-authenticated local demo workspace (`demo@leadbridge.example.com` / `LeadBridgeDemo1!`) with 30 fictional `example.com` buyers stored in `.leadbridge-demo/store.json`. Never enabled automatically in production.

3. **Push schema / run migrations**:
   ```bash
   npm run db:push
   # or apply generated SQL migrations:
   npm run db:migrate
   ```

4. **Generate sample Excel import file & optional fictional seed data** (local dev only):
   ```bash
   npm run sample:excel
   npm run db:seed
   ```
   The seed script creates a fictional demo account (`demo@leadbridge.example.com` / `LeadBridgeDemo1!`) with 30 fictional `example.com` buyer records. It refuses to run when `NODE_ENV === "production"`.

5. **Run the development server**:
   ```bash
   npm run dev
   ```

---

## Quality Assurance Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Create a Neon PostgreSQL database (or link Neon via Vercel Marketplace) and obtain `DATABASE_URL`.
3. Import the project in **Vercel** and configure Environment Variables:
   - `DATABASE_URL`
   - `AUTH_SECRET`
   - `AUTH_URL` (your production `https://...vercel.app` domain)
   - `HUNTER_API_KEY` (optional)
   - `APOLLO_API_KEY` (optional)
4. Run `npm run db:migrate` (or `npm run db:push`) against your production `DATABASE_URL`.
5. Deploy from Vercel.
