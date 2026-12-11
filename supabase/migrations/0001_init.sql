create extension if not exists vector;

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text,
  kind text,
  url text,
  chunk_count int default 0,
  created_at timestamptz default now()
);

create table if not exists public.chunks (
  id bigserial primary key,
  source_id uuid references public.sources on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  content text not null,
  embedding vector(384)
);

create index if not exists chunks_embedding_idx on public.chunks using hnsw (embedding vector_cosine_ops);

create table if not exists public.attempts (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  topic text,
  mode text,
  question text,
  correct boolean,
  confidence int,
  hints_used int default 0,
  created_at timestamptz default now()
);

create table if not exists public.cards (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  topic text,
  prompt text,
  answer text,
  ease real default 2.5,
  interval_days int default 1,
  reps int default 0,
  lapses int default 0,
  due date default (current_date + 1),
  created_at timestamptz default now()
);

alter table public.sources enable row level security;
alter table public.chunks enable row level security;
alter table public.attempts enable row level security;
alter table public.cards enable row level security;

drop policy if exists "own sources" on public.sources;
create policy "own sources" on public.sources for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own chunks" on public.chunks;
create policy "own chunks" on public.chunks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own attempts" on public.attempts;
create policy "own attempts" on public.attempts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own cards" on public.cards;
create policy "own cards" on public.cards for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.match_chunks(query_embedding vector(384), match_count int default 6)
returns table (content text, source_title text, similarity float)
language sql stable
as $$
  select c.content, s.title, 1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  join public.sources s on s.id = c.source_id
  where c.user_id = auth.uid()
  order by c.embedding <=> query_embedding
  limit match_count
$$;
