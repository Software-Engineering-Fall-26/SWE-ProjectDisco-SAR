-- Run after schema.sql. Saved analyses are private to the idea owner.
create table if not exists public.idea_analysis_cache (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  idea_title text not null,
  idea_description text not null,
  idea_looking_for text not null default '',
  result jsonb not null,
  saved_at timestamptz not null default now()
);
alter table public.idea_analysis_cache enable row level security;
revoke all on public.idea_analysis_cache from anon;
grant select, insert, update, delete on public.idea_analysis_cache to authenticated;
drop policy if exists "Owners manage their analysis cache" on public.idea_analysis_cache;
create policy "Owners manage their analysis cache" on public.idea_analysis_cache
  for all to authenticated
  using (idea_analysis_cache.user_id = auth.uid() and exists (
    select 1 from public.ideas i where i.id = idea_analysis_cache.idea_id and i.user_id = auth.uid()
  ))
  with check (idea_analysis_cache.user_id = auth.uid() and exists (
    select 1 from public.ideas i where i.id = idea_analysis_cache.idea_id and i.user_id = auth.uid()
  ));
