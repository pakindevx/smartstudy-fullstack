-- ============================================================================
-- SMARTSTUDY PRODUCTION DATABASE SCHEMA (15 TABLES + TRIGGERS + RLS + STORAGE)
-- ============================================================================
create extension if not exists "pgcrypto";

-- Helper function for automatic updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Trigger to auto-create profile on auth.users signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  university text,
  faculty text,
  major text,
  student_id text,
  avatar_url text,
  language text not null default 'en' check (language in ('en', 'th')),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  timezone text not null default 'Asia/Bangkok',
  date_format text not null default 'MMM dd, yyyy',
  notify_assignments boolean not null default true,
  notify_exams boolean not null default true,
  notify_study boolean not null default true,
  weekly_study_goal_hours numeric(5,2) not null default 15.0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. courses
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_code text not null,
  course_name text not null,
  instructor text,
  credit numeric(3,1) not null default 3.0,
  semester text,
  academic_year text,
  room text,
  color text not null default '#6366F1',
  description text,
  current_grade text,
  score_percentage numeric(5,2),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_courses_user_id on public.courses(user_id);

-- 3. schedules
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  start_time time not null,
  end_time time not null,
  room text,
  instructor text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_schedules_user_day on public.schedules(user_id, day_of_week);

-- 4. assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  description text,
  due_date timestamptz not null,
  priority text not null default 'Medium' check (priority in ('Low','Medium','High')),
  status text not null default 'To Do' check (status in ('To Do','In Progress','Completed','Overdue')),
  attachment_url text,
  attachment_name text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_assignments_user_due on public.assignments(user_id, due_date);

-- 5. exams
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  exam_date date not null,
  start_time time,
  end_time time,
  room text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_exams_user_date on public.exams(user_id, exam_date);

-- 6. notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  is_pinned boolean not null default false,
  attachment_url text,
  attachment_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_notes_user_id on public.notes(user_id);

-- 7. study_sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  duration_minutes int not null check (duration_minutes > 0),
  session_type text not null default 'pomodoro' check (session_type in ('pomodoro','planned','manual')),
  session_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_study_sessions_user_date on public.study_sessions(user_id, session_date);

-- 8. study_goals
create table if not exists public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  goal_type text not null check (goal_type in ('daily','weekly')),
  target_minutes int not null check (target_minutes > 0),
  completed_minutes int not null default 0 check (completed_minutes >= 0),
  target_date date not null default current_date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  mode text not null default 'tutor',
  course_id uuid references public.courses(id) on delete set null,
  document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. ai_messages
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_messages_conv_id on public.ai_messages(conversation_id);

-- 11. documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  file_name text not null,
  file_path text not null,
  file_size bigint not null default 0,
  mime_type text not null,
  extracted_text text,
  chunks jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. flashcards
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  deck_title text not null,
  question text not null,
  answer text not null,
  status text not null default 'new' check (status in ('new','known','need_review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. quizzes
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  score numeric(5,2),
  total_questions int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. quiz_questions
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_type text not null default 'multiple_choice',
  question_text text not null,
  options jsonb,
  correct_answer text not null,
  explanation text,
  user_answer text,
  is_correct boolean,
  created_at timestamptz not null default now()
);

-- 15. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.schedules enable row level security;
alter table public.assignments enable row level security;
alter table public.exams enable row level security;
alter table public.notes enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_goals enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.documents enable row level security;
alter table public.flashcards enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.notifications enable row level security;

-- Owner-only Policies
create policy "profiles_owner" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "courses_owner" on public.courses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "schedules_owner" on public.schedules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "assignments_owner" on public.assignments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "exams_owner" on public.exams for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notes_owner" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "study_sessions_owner" on public.study_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "study_goals_owner" on public.study_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_conversations_owner" on public.ai_conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_messages_owner" on public.ai_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "documents_owner" on public.documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "flashcards_owner" on public.flashcards for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quizzes_owner" on public.quizzes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quiz_questions_owner" on public.quiz_questions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_owner" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private Storage Bucket for Study Documents & Attachments
insert into storage.buckets (id, name, public)
values ('smartstudy-files', 'smartstudy-files', false)
on conflict (id) do nothing;

create policy "Users manage own storage files"
on storage.objects for all
using (bucket_id = 'smartstudy-files' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'smartstudy-files' and (storage.foldername(name))[1] = auth.uid()::text);
