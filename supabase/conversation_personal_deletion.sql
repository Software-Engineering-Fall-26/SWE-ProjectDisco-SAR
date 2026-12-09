-- Run after conversation_deletion.sql and friend_messaging.sql.
-- Deletion clears history only in the current member's view; it does not
-- delete messages or alter the other member's conversation.
alter table public.conversation_members
  add column if not exists history_cleared_at timestamptz;

-- Preserve the deletion boundary for conversations still hidden from a user.
update public.conversation_members
set history_cleared_at = deleted_at
where deleted_at is not null and history_cleared_at is null;

create or replace function public.delete_conversation_for_current_user(p_conversation_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare deleted_time timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  update public.conversation_members
  set deleted_at = deleted_time, history_cleared_at = deleted_time
  where conversation_id = p_conversation_id and user_id = auth.uid();
  if not found then raise exception 'Conversation not found or you are not a participant.'; end if;
end;
$$;
revoke all on function public.delete_conversation_for_current_user(uuid) from public, anon;
grant execute on function public.delete_conversation_for_current_user(uuid) to authenticated;

-- Enforce the same per-user boundary on direct message reads, in addition to
-- the existing membership policies. The other participant's boundary is separate.
create or replace function public.message_after_personal_deletion(p_conversation_id uuid, p_created_at timestamptz)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members m
    where m.conversation_id = p_conversation_id and m.user_id = auth.uid()
      and (m.history_cleared_at is null or p_created_at > m.history_cleared_at)
  );
$$;
revoke all on function public.message_after_personal_deletion(uuid, timestamptz) from public, anon;
grant execute on function public.message_after_personal_deletion(uuid, timestamptz) to authenticated;
drop policy if exists "Messages respect personal deletion" on public.messages;
create policy "Messages respect personal deletion" on public.messages
  as restrictive for select to authenticated
  using (public.message_after_personal_deletion(conversation_id, created_at));
notify pgrst, 'reload schema';
