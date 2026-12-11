grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on public.sources, public.chunks, public.attempts, public.cards to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.match_chunks(vector(384), int) to authenticated;
