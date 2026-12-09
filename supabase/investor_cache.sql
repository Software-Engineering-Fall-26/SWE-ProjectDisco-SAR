-- Run after schema.sql. Each idea's owner can access only their own cache.
create table if not exists public.idea_investor_cache (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  idea_title text not null,
  idea_description text not null,
  idea_looking_for text not null default '',
  result jsonb not null,
  saved_at timestamptz not null default now()
);

alter table public.idea_investor_cache enable row level security;
revoke all on public.idea_investor_cache from anon;
grant select, insert, update, delete on public.idea_investor_cache to authenticated;

drop policy if exists "Owners can read their investor cache" on public.idea_investor_cache;
create policy "Owners can read their investor cache" on public.idea_investor_cache
  for select to authenticated using (user_id = auth.uid() and exists (
    select 1 from public.ideas where id = idea_id and user_id = auth.uid()
  ));
drop policy if exists "Owners can insert their investor cache" on public.idea_investor_cache;
create policy "Owners can insert their investor cache" on public.idea_investor_cache
  for insert to authenticated with check (user_id = auth.uid() and exists (
    select 1 from public.ideas where id = idea_id and user_id = auth.uid()
  ));
drop policy if exists "Owners can update their investor cache" on public.idea_investor_cache;
create policy "Owners can update their investor cache" on public.idea_investor_cache
  for update to authenticated using (user_id = auth.uid() and exists (
    select 1 from public.ideas where id = idea_id and user_id = auth.uid()
  )) with check (user_id = auth.uid() and exists (
    select 1 from public.ideas where id = idea_id and user_id = auth.uid()
  ));
drop policy if exists "Owners can delete their investor cache" on public.idea_investor_cache;
create policy "Owners can delete their investor cache" on public.idea_investor_cache
  for delete to authenticated using (user_id = auth.uid() and exists (
    select 1 from public.ideas where id = idea_id and user_id = auth.uid()
  ));
