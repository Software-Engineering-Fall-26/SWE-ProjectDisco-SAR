-- Run after friends.sql, public_idea_board.sql and idea_moderation.sql.
-- Friends-only ideas are visible to the owner and current accepted friends.
alter table public.ideas
  add column if not exists is_friends_only boolean not null default false;

alter table public.ideas drop constraint if exists ideas_one_shared_audience;
alter table public.ideas add constraint ideas_one_shared_audience
  check (not (is_public and is_friends_only));

create or replace function public.is_accepted_friend(p_owner_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.friend_requests f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.recipient_id = p_owner_id)
        or (f.recipient_id = auth.uid() and f.requester_id = p_owner_id))
  );
$$;
revoke all on function public.is_accepted_friend(uuid) from public, anon;
grant execute on function public.is_accepted_friend(uuid) to authenticated;

drop policy if exists "Accepted friends can view friends-only ideas" on public.ideas;
create policy "Accepted friends can view friends-only ideas"
  on public.ideas for select to authenticated
  using (is_friends_only and not is_public and moderation_status = 'visible'
    and public.is_accepted_friend(user_id));
