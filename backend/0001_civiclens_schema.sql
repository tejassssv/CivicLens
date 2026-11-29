-- CivicLens schema: profiles, civic reports, policy documents.
-- PostGIS and pgvector live in the extensions schema on hosted Supabase.
-- Safe to re-run: objects are created only when missing.

create extension if not exists postgis with schema extensions;
create extension if not exists vector with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'citizen'
    constraint profiles_role_check check (role in ('citizen', 'official', 'admin')),
  ward_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.civic_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  title text not null,
  description text not null default '',
  category text not null default 'Other'
    constraint civic_reports_category_check check (
      category in (
        'Pothole',
        'Garbage',
        'Water Leakage',
        'Broken Streetlight',
        'Damaged Infrastructure',
        'Other'
      )
    ),
  status text not null default 'open'
    constraint civic_reports_status_check check (
      status in ('open', 'in_progress', 'resolved', 'rejected')
    ),
  location extensions.geography(Point, 4326) not null,
  media_urls text[] not null default '{}',
  ai_summary text,
  ai_priority_score smallint
    constraint civic_reports_priority_check check (
      ai_priority_score is null or ai_priority_score between 1 and 5
    ),
  embedding extensions.vector(1536),
  created_at timestamptz not null default now()
);

create table if not exists public.civic_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  ward_id uuid,
  embedding extensions.vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_ward_idx on public.profiles (ward_id);
create index if not exists civic_reports_reporter_idx on public.civic_reports (reporter_id);
create index if not exists civic_reports_status_created_idx
  on public.civic_reports (status, created_at desc);
create index if not exists civic_reports_category_idx on public.civic_reports (category);
create index if not exists civic_reports_location_gist
  on public.civic_reports using gist (location);
create index if not exists civic_reports_embedding_hnsw
  on public.civic_reports using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists civic_documents_ward_idx on public.civic_documents (ward_id);
create index if not exists civic_documents_embedding_hnsw
  on public.civic_documents using hnsw (embedding extensions.vector_cosine_ops);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

comment on table public.profiles is 'One row per auth user. Role changes are restricted in 0002.';
comment on table public.civic_reports is 'Citizen issue reports. AI columns are filled by the triage edge function.';
comment on table public.civic_documents is 'Ward policy text used for retrieval. Optional for report triage.';
