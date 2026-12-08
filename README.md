# SmartStudy — AI-Powered University Study Management Platform

**Tagline:** *Your University Life, Organized.*

SmartStudy is a full-stack SaaS web application built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + Auth + Storage + RLS)**, **Recharts**, and **Server-Side AI Integration**.

---

## 1. Project Structure

```text
smartstudy-fullstack/
├── .env.example
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── supabase/
│   └── migrations/
│       └── 001_smartstudy_schema.sql
└── src/
    ├── middleware.ts
    ├── types/
    │   └── database.ts
    ├── lib/
    │   ├── utils.ts
    │   ├── validations.ts
    │   └── supabase/
    │       ├── client.ts
    │       └── server.ts
    ├── components/
    │   ├── layout/
    │   │   ├── dashboard-shell.tsx
    │   │   ├── sidebar.tsx
    │   │   └── topbar.tsx
    │   └── ui/
    │       ├── confirm-dialog.tsx
    │       ├── skeleton.tsx
    │       └── toast.tsx
    └── app/
        ├── globals.css
        ├── layout.tsx
        ├── page.tsx                         # Landing Page (/)
        ├── auth/callback/route.ts           # OAuth Callback
        ├── (auth)/
        │   ├── login/page.tsx               # Sign In (/login)
        │   ├── register/page.tsx            # Sign Up (/register)
        │   ├── forgot-password/page.tsx     # Forgot Password
        │   └── reset-password/page.tsx      # Reset Password
        ├── (dashboard)/
        │   ├── layout.tsx                   # Auth Guard + Main Layout
        │   ├── dashboard/page.tsx           # Main Dashboard (/dashboard)
        │   ├── courses/
        │   │   ├── page.tsx                 # Course Management (/courses)
        │   │   └── [id]/page.tsx            # Course Detail (/courses/[id])
        │   ├── timetable/page.tsx           # Conflict-Free Timetable (/timetable)
        │   ├── assignments/page.tsx         # Assignment Tracker (/assignments)
        │   ├── planner/page.tsx             # Study Planner & Pomodoro (/planner)
        │   ├── notes/page.tsx               # Notes Management (/notes)
        │   ├── assistant/page.tsx           # AI Study Assistant (/assistant)
        │   ├── analytics/page.tsx           # Recharts Analytics (/analytics)
        │   └── settings/page.tsx            # Profile & Settings (/settings)
        └── api/
            ├── ai/route.ts                  # Server-side AI Endpoint + Rate Limit
            ├── documents/route.ts           # File Upload + Chunking for RAG
            └── seed/route.ts                # Optional Sample Data Seeder
```

---

## 2. Installation & Local Setup

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your credentials inside `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY` (Server-side only — never exposed to the browser)

### Step 3: Set Up Supabase Database & Storage
1. Open your Supabase Project Dashboard → **SQL Editor**.
2. Paste the entire contents of `supabase/migrations/001_smartstudy_schema.sql` and click **Run**.
3. This creates all **15 tables**, **indexes**, **auto-profile trigger**, **Row Level Security (RLS) policies**, and the private `smartstudy-files` storage bucket.
4. *(Optional)* In **Authentication → Providers → Google**, configure Google OAuth Client ID & Secret if you want Google Sign-In enabled.

### Step 4: Run Localhost
```bash
npm run dev
```
Visit `http://localhost:3000`.

---

## 3. Build & Production Deployment (Vercel)
1. Push this repository to GitHub.
2. Import the repository into **Vercel**.
3. Add all environment variables from `.env.local` into Vercel **Project Settings → Environment Variables**.
4. Run `npm run typecheck && npm run build` locally to verify zero TypeScript or build errors before deploying.
