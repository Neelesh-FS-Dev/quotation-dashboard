# Quotation Analytics & Auto-Fill Dashboard

A full-stack Next.js 14 web app for an electrical contracting business. Upload past quotation Excel files to build a rate database, analyze business performance, auto-fill new blank BOQ files using historical rates, and chat with Claude about your data.

## Stack

- Next.js 14 (App Router)
- Supabase PostgreSQL (with pg_trgm for fuzzy matching)
- Anthropic Claude API (streaming)
- SheetJS (xlsx) for Excel parsing and writing
- Recharts for charts
- Tailwind CSS
- sonner for toasts

## Setup

1. `npm install`
2. Copy `.env.local.example` to `.env.local` and fill in your Supabase + Anthropic keys.
3. Run the SQL in `supabase/schema.sql` against your Supabase project.
4. `npm run dev`

## Pages

- `/` — Dashboard with metrics and charts
- `/upload` — Import past quotations
- `/autofill` — Fill a blank BOQ with historical rates
- `/chat` — Ask Claude about your business
- `/projects` — Project list and detail
- `/rates` — Rate database browser

## Deploy

Push to GitHub and import on Vercel. Add the three env vars in Vercel project settings.
