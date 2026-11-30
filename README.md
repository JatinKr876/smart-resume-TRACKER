# Smart Resume & Interview Preparation Assistant

A full-stack student productivity and career preparation platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Supabase (Auth + PostgreSQL + RLS)**, and **Google Gemini API**.

## Features

1. **Resume Analyzer**
   - Upload real **PDF** (`unpdf`) or **DOCX** (`mammoth`) resumes (up to 5 MB).
   - Extracts actual document text and performs structured AI auditing via Google Gemini.
   - Scores overall quality and ATS compatibility, flags mistakes/missing info/weak sections, and recommends strictly grounded summary, skill, project, and ATS improvements without fabricating experience.
2. **Project Assistant**
   - Add, edit, and delete projects with title, description, technologies, GitHub URL, and live link.
   - Generate ATS-ready resume bullets, architecture breakdowns, technology roles, 60–90s interview walkthroughs, and project-specific technical interview questions.
3. **AI Interview Preparation**
   - Generate personalized question banks across **Technical**, **HR**, **Project-Based**, **Programming & DSA**, and **CS Fundamentals (OOPs / DBMS / OS)** tailored to your resume, projects, target role, and difficulty (`Beginner`, `Intermediate`, `Advanced`).
   - Includes suggested answers, conceptual explanations, and key evaluation points.
4. **AI Mock Interview**
   - Interactive mock interview studio with real-time AI scoring, missing technical point detection, suggested stronger answers, contextual follow-up question practice, and persistent session history.
5. **Dashboard & Profile**
   - Overview of latest resume score, total/analyzed projects, identified skills, interview preparation progress, recent activities, and prioritized recommendations.

---

## Local Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase Database & Auth
1. Create a new project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** in your Supabase dashboard and run the full contents of [`supabase/schema.sql`](supabase/schema.sql).
3. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your Vercel deployment URL `https://<your-app>.vercel.app/auth/callback`) to **Redirect URLs**.

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase Anon / Publishable key
- `GEMINI_API_KEY` — Your Google Gemini API key (server-side only)
- `GEMINI_MODEL` — Optional (defaults to `gemini-2.5-flash`)

### 4. Run locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to GitHub & Vercel

1. Push this repository to GitHub (`.env*` is ignored via `.gitignore` so secrets are never committed).
2. Import the repository into [Vercel](https://vercel.com/new).
3. Add all environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`) in Vercel **Project Settings → Environment Variables**.
4. Deploy. After deployment, add your production `/auth/callback` URL to Supabase **Authentication → URL Configuration → Redirect URLs**.
