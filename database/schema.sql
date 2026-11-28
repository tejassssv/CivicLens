-- Initial CivicLens schema for Supabase/PostgreSQL.
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null,
  image_url text,
  issue_type text not null,
  description text,
  latitude double precision not null,
  longitude double precision not null,
  severity text not null default 'Unknown',
  confidence numeric(4,3),
  status text not null default 'Submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists complaints_created_at_idx on public.complaints (created_at desc);
create index if not exists complaints_location_idx on public.complaints (latitude, longitude);
