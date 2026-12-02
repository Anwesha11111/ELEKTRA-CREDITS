# ELEKTRA CREDITS

**Member Intelligence & Contribution Management Platform** for **Team Elektra (RVCE)**.

## Overview

ELEKTRA CREDITS tracks member contributions, tasks, multi-vertical projects, leaderboards, and Skill Credits (SC) using an immutable PostgreSQL ledger and 5-tier Role-Based Access Control (RBAC).

## Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend & Database:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security)
- **State & Exports:** Zustand, TanStack Query, SheetJS (`xlsx`), jsPDF

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase URL, anon key, and service role key.
3. **Initialize Supabase schema & seed data:**
   Run `supabase/FULL_SETUP.sql` in your Supabase SQL Editor.
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
