-- Smart Resume & Interview Preparation Assistant
-- Run this SQL in your Supabase Project -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  target_role text default 'Software Engineer',
  experience_level text default 'Student / Intern',
  college_or_company text,
  graduation_year text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Resumes & Analysis
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_type text not null,
  file_size integer not null,
  raw_text text not null,
  overall_score integer not null default 0,
  ats_score integer not null default 0,
  parsed_data jsonb not null default '{}'::jsonb,
  analysis jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. User Projects & AI Insights
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null,
  technologies text[] not null default '{}',
  github_url text,
  live_url text,
  ai_insights jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Interview Preparation Question Sets
create table if not exists public.interview_prep_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_role text not null,
  difficulty text not null,
  categories text[] not null default '{}',
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Mock Interview Sessions
create table if not exists public.mock_interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_role text not null,
  difficulty text not null,
  focus_area text not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  overall_score integer,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 6. Mock Interview Turns (Questions, Answers & Evaluations)
create table if not exists public.mock_interview_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.mock_interviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  turn_index integer not null,
  question_text text not null,
  category text not null,
  user_answer text,
  score integer,
  feedback text,
  missing_points text[] not null default '{}',
  better_answer text,
  follow_up_question text,
  created_at timestamptz not null default now()
);

-- 7. Activity Logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null,
  title text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_resumes_user_created on public.resumes(user_id, created_at desc);
create index if not exists idx_projects_user_updated on public.projects(user_id, updated_at desc);
create index if not exists idx_prep_sets_user_created on public.interview_prep_sets(user_id, created_at desc);
create index if not exists idx_mock_interviews_user_created on public.mock_interviews(user_id, created_at desc);
create index if not exists idx_mock_turns_session_idx on public.mock_interview_turns(session_id, turn_index asc);
create index if not exists idx_activity_logs_user_created on public.activity_logs(user_id, created_at desc);

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_resumes_updated_at on public.resumes;
create trigger trg_resumes_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.projects enable row level security;
alter table public.interview_prep_sets enable row level security;
alter table public.mock_interviews enable row level security;
alter table public.mock_interview_turns enable row level security;
alter table public.activity_logs enable row level security;

-- RLS Policies
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Users can view own resumes" on public.resumes
  for select using (auth.uid() = user_id);
create policy "Users can insert own resumes" on public.resumes
  for insert with check (auth.uid() = user_id);
create policy "Users can update own resumes" on public.resumes
  for update using (auth.uid() = user_id);
create policy "Users can delete own resumes" on public.resumes
  for delete using (auth.uid() = user_id);

create policy "Users can view own projects" on public.projects
  for select using (auth.uid() = user_id);
create policy "Users can insert own projects" on public.projects
  for insert with check (auth.uid() = user_id);
create policy "Users can update own projects" on public.projects
  for update using (auth.uid() = user_id);
create policy "Users can delete own projects" on public.projects
  for delete using (auth.uid() = user_id);

create policy "Users can view own prep sets" on public.interview_prep_sets
  for select using (auth.uid() = user_id);
create policy "Users can insert own prep sets" on public.interview_prep_sets
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own prep sets" on public.interview_prep_sets
  for delete using (auth.uid() = user_id);

create policy "Users can view own mock interviews" on public.mock_interviews
  for select using (auth.uid() = user_id);
create policy "Users can insert own mock interviews" on public.mock_interviews
  for insert with check (auth.uid() = user_id);
create policy "Users can update own mock interviews" on public.mock_interviews
  for update using (auth.uid() = user_id);
create policy "Users can delete own mock interviews" on public.mock_interviews
  for delete using (auth.uid() = user_id);

create policy "Users can view own mock turns" on public.mock_interview_turns
  for select using (auth.uid() = user_id);
create policy "Users can insert own mock turns" on public.mock_interview_turns
  for insert with check (auth.uid() = user_id);
create policy "Users can update own mock turns" on public.mock_interview_turns
  for update using (auth.uid() = user_id);
create policy "Users can delete own mock turns" on public.mock_interview_turns
  for delete using (auth.uid() = user_id);

create policy "Users can view own activity logs" on public.activity_logs
  for select using (auth.uid() = user_id);
create policy "Users can insert own activity logs" on public.activity_logs
  for insert with check (auth.uid() = user_id);
