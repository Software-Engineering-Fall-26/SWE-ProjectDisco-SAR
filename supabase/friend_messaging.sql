-- Run this in the Supabase SQL editor.
-- Messages calls public.open_friend_conversation(p_friend_id) when you
-- message an accepted friend. PostgREST returns "schema cache" until this
-- function exists and the API schema is reloaded.

alter table public.conversation_members
  add column if not exists deleted_at timestamptz;

drop function if exists public.open_friend_conversation(uuid);

-- Only accepted friends may start a conversation through this function.
create or replace function public.open_friend_conversation(p_friend_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  result_id uuid;
begin
  if current_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_friend_id is null or p_friend_id = current_user_id then
    raise exception 'Choose a friend to message.';
  end if;

  if not exists (
    select 1
    from public.friend_requests f
    where f.status = 'accepted'
      and least(f.requester_id, f.recipient_id) = least(current_user_id, p_friend_id)
      and greatest(f.requester_id, f.recipient_id) = greatest(current_user_id, p_friend_id)
  ) then
    raise exception 'You can only message accepted friends.';
  end if;

  -- Serialize attempts from either participant so two clicks do not create duplicates.
  perform pg_advisory_xact_lock(
    hashtextextended(
      least(current_user_id, p_friend_id)::text || greatest(current_user_id, p_friend_id)::text,
      0
    )
  );

  select c.id
  into result_id
  from public.conversations c
  join public.conversation_members mine
    on mine.conversation_id = c.id
   and mine.user_id = current_user_id
  join public.conversation_members theirs
    on theirs.conversation_id = c.id
   and theirs.user_id = p_friend_id
  where c.type = 'direct'
    and (
      select count(*)
      from public.conversation_members m
      where m.conversation_id = c.id
    ) = 2
  -- Prefer an existing visible thread over hidden ones, then the newest.
  -- If all threads are hidden for this user, reopening restores the newest.
  order by (mine.deleted_at is null) desc, c.created_at desc, c.id desc
  limit 1;

  if result_id is null then
    insert into public.conversations (type)
    values ('direct')
    returning id into result_id;

    insert into public.conversation_members (conversation_id, user_id)
    values
      (result_id, current_user_id),
      (result_id, p_friend_id);
  else
    update public.conversation_members
    set deleted_at = null
    where conversation_id = result_id
      and user_id = current_user_id
      and deleted_at is not null;
  end if;

  return result_id;
end;
$$;

revoke all on function public.open_friend_conversation(uuid) from public, anon;
grant execute on function public.open_friend_conversation(uuid) to authenticated;

notify pgrst, 'reload schema';
