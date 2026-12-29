create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_type text not null,
  content_sha256 text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null,
  embedding vector(1536),
  token_count integer not null check (token_count >= 0),
  unique (document_id, chunk_index)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  rubric_version text not null,
  idempotency_key text not null unique,
  decision text not null check (decision in ('PASS', 'NEEDS_CHECKER', 'REJECT')),
  summary text not null,
  findings jsonb not null default '[]'::jsonb,
  status text not null check (status in ('AI_EVALUATED', 'APPROVED', 'FLAGGED')),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  actor_role text not null check (actor_role in ('SYSTEM', 'MAKER', 'CHECKER')),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_chunks_embedding_hnsw
  on public.chunks
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

create index if not exists idx_chunks_document_id
  on public.chunks (document_id);

create index if not exists idx_reviews_document_id
  on public.reviews (document_id);

create index if not exists idx_audit_events_review_id
  on public.audit_events (review_id);

-- Strictly append-only compliance audit trail: blocks UPDATE and DELETE
-- (including cascading deletes originating from parent reviews) unless
-- explicitly altered by a privileged migration.
create or replace function public.prevent_audit_events_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_events is strictly append-only; % is not permitted', tg_op;
end;
$$;

drop trigger if exists trg_audit_events_append_only on public.audit_events;

create trigger trg_audit_events_append_only
  before update or delete on public.audit_events
  for each row
  execute function public.prevent_audit_events_mutation();

create or replace function public.match_chunks(
  p_document_id uuid,
  p_query_embedding vector(1536),
  p_match_count integer default 6
)
returns table (
  id uuid,
  chunk_index integer,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    c.id,
    c.chunk_index,
    c.content,
    (1 - (c.embedding <=> p_query_embedding))::double precision as similarity
  from public.chunks as c
  where c.document_id = p_document_id
    and c.embedding is not null
  order by c.embedding <=> p_query_embedding asc
  limit greatest(least(coalesce(p_match_count, 6), 100), 0);
$$;

alter table public.documents enable row level security;
alter table public.chunks enable row level security;
alter table public.reviews enable row level security;
alter table public.audit_events enable row level security;
