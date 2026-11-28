-- Nearby duplicate search: same neighborhood (PostGIS) and similar meaning (pgvector).
-- security invoker so Row Level Security on civic_reports still applies.
-- Cosine distance operator <=> matches the HNSW index from 0001.
-- Apply 0001 and 0002 before this file.

create or replace function public.match_nearby_reports(
  query_embedding extensions.vector(1536),
  query_lat double precision,
  query_lng double precision,
  match_radius_m double precision default 200,
  match_count integer default 10,
  similarity_threshold double precision default 0.82,
  exclude_id uuid default null
)
returns table (
  id uuid,
  title text,
  description text,
  category text,
  status text,
  distance_m double precision,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    r.id,
    r.title,
    r.description,
    r.category,
    r.status,
    st_distance(
      r.location,
      st_setsrid(st_makepoint(query_lng, query_lat), 4326)::extensions.geography
    ) as distance_m,
    (1 - (r.embedding <=> query_embedding))::double precision as similarity
  from public.civic_reports r
  where r.embedding is not null
    and (exclude_id is null or r.id <> exclude_id)
    and st_dwithin(
      r.location,
      st_setsrid(st_makepoint(query_lng, query_lat), 4326)::extensions.geography,
      greatest(coalesce(match_radius_m, 200), 0)
    )
    and (1 - (r.embedding <=> query_embedding)) >= coalesce(similarity_threshold, 0.82)
  order by r.embedding <=> query_embedding
  limit least(coalesce(match_count, 10), 50);
$$;

revoke all on function public.match_nearby_reports(
  extensions.vector,
  double precision,
  double precision,
  double precision,
  integer,
  double precision,
  uuid
) from public;

grant execute on function public.match_nearby_reports(
  extensions.vector,
  double precision,
  double precision,
  double precision,
  integer,
  double precision,
  uuid
) to authenticated, service_role;

comment on function public.match_nearby_reports(
  extensions.vector,
  double precision,
  double precision,
  double precision,
  integer,
  double precision,
  uuid
) is 'Flags possible duplicate reports inside a meter radius. Callers review matches; nothing is merged.';
