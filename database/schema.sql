-- Run in the Supabase SQL editor before starting the API with Supabase enabled.
create extension if not exists pgcrypto;

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null,
  image_url text,
  issue_type text not null,
  description text not null,
  recommended_action text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  severity text not null default 'Unknown'
    check (severity in ('Low', 'Medium', 'High', 'Unknown')),
  confidence numeric(4,3) not null default 0
    check (confidence between 0 and 1),
  safety_risk double precision not null default 0
    check (safety_risk between 0 and 100),
  confirmation_count integer not null default 0
    check (confirmation_count >= 0),
  priority_score double precision not null default 0
    check (priority_score between 0 and 100),
  possible_duplicates uuid[] not null default '{}',
  status text not null default 'Submitted'
    check (status in ('Submitted', 'Acknowledged', 'In Review', 'In Progress', 'Resolved', 'Rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe to apply to the original starter table, too.
alter table public.complaints add column if not exists recommended_action text;
alter table public.complaints add column if not exists safety_risk double precision not null default 0;
alter table public.complaints add column if not exists confirmation_count integer not null default 0;
alter table public.complaints add column if not exists priority_score double precision not null default 0;
alter table public.complaints add column if not exists possible_duplicates uuid[] not null default '{}';

create index if not exists complaints_created_at_idx
  on public.complaints (created_at desc);
create index if not exists complaints_location_idx
  on public.complaints (latitude, longitude);
create index if not exists complaints_status_idx
  on public.complaints (status);
create index if not exists complaints_issue_type_idx
  on public.complaints (issue_type);

alter table public.complaints enable row level security;
grant select, insert, update on public.complaints to service_role;

-- Images remain private; the backend returns short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-images',
  'complaint-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;
