create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  goal text not null,
  mode text not null default 'career',
  profile_context text,
  summary text,
  weeks int default 5,
  pillars jsonb not null default '[]'::jsonb,
  researched_sources jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

alter table public.courses enable row level security;
drop policy if exists "own courses" on public.courses;
create policy "own courses" on public.courses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.sources add column if not exists course_id uuid references public.courses on delete cascade;
alter table public.sources add column if not exists category text default 'material';
alter table public.attempts add column if not exists course_id uuid references public.courses on delete cascade;
alter table public.cards add column if not exists course_id uuid references public.courses on delete cascade;

create index if not exists sources_course_idx on public.sources(course_id);
create index if not exists attempts_course_idx on public.attempts(course_id);
create index if not exists cards_course_idx on public.cards(course_id);

grant select, insert, update, delete on public.courses to authenticated;

drop function if exists public.match_chunks(vector(384), int);

create or replace function public.match_chunks(
  query_embedding vector(384),
  match_count int default 6,
  p_course_id uuid default null
)
returns table (content text, source_title text, source_category text, similarity float)
language sql stable
as $$
  select
    c.content,
    s.title as source_title,
    coalesce(s.category, 'material') as source_category,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  join public.sources s on s.id = c.source_id
  where c.user_id = auth.uid()
    and (p_course_id is null or s.course_id = p_course_id or s.course_id is null)
  order by c.embedding <=> query_embedding
  limit match_count
$$;

grant execute on function public.match_chunks(vector(384), int, uuid) to authenticated;
