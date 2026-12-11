-- Run after the messaging tables and conversation deletion functions exist.
begin;

-- A sender must belong to the conversation, even if another permissive policy
-- is added later. The existing sender policy still prevents impersonation.
drop policy if exists "Message inserts require membership" on public.messages;
create policy "Message inserts require membership" on public.messages
  as restrictive for insert to authenticated
  with check (auth.uid() = sender_id and public.is_conversation_member(conversation_id));

-- Membership identities and personal-deletion boundaries are managed by
-- security-definer functions, not by direct client updates.
revoke update on public.conversation_members from public, anon, authenticated;
revoke update (conversation_id, user_id, joined_at, last_read_at, deleted_at, history_cleared_at)
  on public.conversation_members from public, anon, authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;

-- The database supplies IDs and timestamps, so a sender cannot backdate or
-- future-date messages around another participant's deletion boundary.
revoke insert on public.messages from public, anon, authenticated;
revoke insert (id, conversation_id, sender_id, content, created_at)
  on public.messages from public, anon, authenticated;
grant insert (conversation_id, sender_id, content) on public.messages to authenticated;

commit;
