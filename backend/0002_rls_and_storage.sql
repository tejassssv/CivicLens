-- Row level security, privilege tightening, and the report-media bucket.
-- Policies call (select auth.uid()) so the planner caches the claim once per statement.
-- Apply 0001 before this file.

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated, service_role;

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.role is not distinct from old.role then
    return new;
  end if;
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if auth.uid() is null and current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;
  if exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  ) then
    return new;
  end if;
  raise exception 'only an admin can change role';
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row
  execute function public.protect_profile_role();

-- End users can edit their own report text and status.
-- Priority, summary, embedding, and the reporter stay under the service role.
create or replace function public.protect_report_managed_fields()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  new.reporter_id := old.reporter_id;
  new.ai_summary := old.ai_summary;
  new.ai_priority_score := old.ai_priority_score;
  new.embedding := old.embedding;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists civic_reports_protect_managed_fields on public.civic_reports;
create trigger civic_reports_protect_managed_fields
  before update on public.civic_reports
  for each row
  execute function public.protect_report_managed_fields();

alter table public.profiles enable row level security;
alter table public.civic_reports enable row level security;
alter table public.civic_documents enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.civic_reports from anon, authenticated;
revoke all on table public.civic_documents from anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select on table public.civic_reports to anon, authenticated;
grant insert, update on table public.civic_reports to authenticated;
grant select on table public.civic_documents to anon, authenticated;
grant insert, update, delete on table public.civic_documents to authenticated;
grant all on table public.profiles, public.civic_reports, public.civic_documents to service_role;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_role() = 'admin'
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_role() = 'admin'
  )
  with check (
    id = (select auth.uid())
    or public.current_user_role() = 'admin'
  );

drop policy if exists civic_reports_read on public.civic_reports;
create policy civic_reports_read
  on public.civic_reports
  for select
  to anon, authenticated
  using (true);

-- Any signed-in citizen, official, or admin may file a report as themselves.
-- AI fields must arrive null; the triage function fills them with the service role.
drop policy if exists civic_reports_insert on public.civic_reports;
create policy civic_reports_insert
  on public.civic_reports
  for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
    and embedding is null
    and ai_summary is null
    and ai_priority_score is null
    and public.current_user_role() in ('citizen', 'official', 'admin')
  );

drop policy if exists civic_reports_update on public.civic_reports;
create policy civic_reports_update
  on public.civic_reports
  for update
  to authenticated
  using (
    reporter_id = (select auth.uid())
    or public.current_user_role() in ('official', 'admin')
  )
  with check (
    reporter_id = (select auth.uid())
    or public.current_user_role() in ('official', 'admin')
  );

drop policy if exists civic_documents_read on public.civic_documents;
create policy civic_documents_read
  on public.civic_documents
  for select
  to anon, authenticated
  using (true);

drop policy if exists civic_documents_insert on public.civic_documents;
create policy civic_documents_insert
  on public.civic_documents
  for insert
  to authenticated
  with check (public.current_user_role() in ('official', 'admin'));

drop policy if exists civic_documents_update on public.civic_documents;
create policy civic_documents_update
  on public.civic_documents
  for update
  to authenticated
  using (public.current_user_role() in ('official', 'admin'))
  with check (public.current_user_role() in ('official', 'admin'));

drop policy if exists civic_documents_delete on public.civic_documents;
create policy civic_documents_delete
  on public.civic_documents
  for delete
  to authenticated
  using (public.current_user_role() in ('official', 'admin'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-media',
  'report-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Object name must be {auth.uid()}/filename so one user cannot overwrite another.
drop policy if exists report_media_public_read on storage.objects;
create policy report_media_public_read
  on storage.objects
  for select
  to public
  using (bucket_id = 'report-media');

drop policy if exists report_media_authenticated_insert on storage.objects;
create policy report_media_authenticated_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists report_media_owner_update on storage.objects;
create policy report_media_owner_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists report_media_owner_delete on storage.objects;
create policy report_media_owner_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
