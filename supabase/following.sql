-- Run after friends.sql, notifications.sql, public_idea_board.sql and idea_moderation.sql.
create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
alter table public.user_follows enable row level security;
revoke all on public.user_follows from public, anon, authenticated;

create or replace function public.following_ids()
returns table (user_id uuid)
language sql security definer set search_path = public
as $$
  select f.followed_id from public.user_follows f where f.follower_id = auth.uid()
  union
  select case when f.requester_id = auth.uid() then f.recipient_id else f.requester_id end
    from public.friend_requests f
    where f.status = 'accepted' and auth.uid() in (f.requester_id, f.recipient_id);
$$;

create or replace function public.follow_status(p_user_id uuid)
returns text language sql security definer set search_path = public
as $$
  select case
    when auth.uid() is null or p_user_id = auth.uid() then 'self'
    when exists (select 1 from public.friend_requests f where f.status = 'accepted'
      and auth.uid() in (f.requester_id, f.recipient_id)
      and p_user_id in (f.requester_id, f.recipient_id)) then 'friend'
    when exists (select 1 from public.user_follows f where f.follower_id = auth.uid() and f.followed_id = p_user_id) then 'following'
    else 'not_following' end;
$$;

create or replace function public.set_follow(p_user_id uuid, p_follow boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if p_user_id is null or p_user_id = auth.uid() or p_follow is null then raise exception 'Invalid follow request.'; end if;
  if p_follow then
    if not exists (select 1 from public.profiles where id = p_user_id and is_public) then
      raise exception 'This member is not available.';
    end if;
    if public.follow_status(p_user_id) = 'friend' then return; end if;
    insert into public.user_follows (follower_id, followed_id)
    values (auth.uid(), p_user_id) on conflict do nothing;
  else
    delete from public.user_follows where follower_id = auth.uid() and followed_id = p_user_id;
  end if;
end;
$$;

create or replace function public.notify_followers_of_public_idea()
returns trigger language plpgsql security definer set search_path = public
as $$
declare author_name text;
begin
  if not new.is_public or new.moderation_status <> 'visible' then return new; end if;
  if tg_op = 'UPDATE' and old.is_public then return new; end if;
  select coalesce(nullif(trim(display_name), ''), 'A member') into author_name
    from public.profiles where id = new.user_id;
  insert into public.notifications (user_id, actor_id, idea_id, type, message)
  select recipients.user_id, new.user_id, new.id, 'followed_idea',
    coalesce(author_name, 'A member') || ' published a public idea: ' || new.title
  from (
    select follower_id as user_id from public.user_follows where followed_id = new.user_id
    union
    select case when requester_id = new.user_id then recipient_id else requester_id end
      from public.friend_requests where status = 'accepted' and new.user_id in (requester_id, recipient_id)
  ) recipients
  where recipients.user_id <> new.user_id;
  return new;
end;
$$;

drop trigger if exists notify_followers_after_idea_published on public.ideas;
create trigger notify_followers_after_idea_published
  after insert or update of is_public on public.ideas
  for each row execute function public.notify_followers_of_public_idea();

revoke all on function public.following_ids() from public, anon;
revoke all on function public.follow_status(uuid) from public, anon;
revoke all on function public.set_follow(uuid, boolean) from public, anon;
grant execute on function public.following_ids() to authenticated;
grant execute on function public.follow_status(uuid) to authenticated;
grant execute on function public.set_follow(uuid, boolean) to authenticated;
