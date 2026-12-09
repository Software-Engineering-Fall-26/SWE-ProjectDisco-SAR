-- Run after idea_moderation.sql and notifications.sql.
-- Reports stay in this table for developers to review in the Supabase dashboard.
-- This does not automatically restore previously hidden ideas.
drop trigger if exists idea_reports_hide_idea on public.idea_reports;

alter table public.idea_reports
  add column if not exists review_status text not null default 'pending',
  add column if not exists reviewed_at timestamptz;
alter table public.idea_reports drop constraint if exists idea_reports_review_status_check;
alter table public.idea_reports add constraint idea_reports_review_status_check
  check (review_status in ('pending', 'reviewed', 'dismissed'));
create index if not exists idea_reports_review_queue_idx
  on public.idea_reports (review_status, created_at desc);

-- Only the database administrator can change review status; reporters may
-- submit a pending report and read their own, but cannot mark it reviewed.
drop policy if exists "Users can report a public idea" on public.idea_reports;
create policy "Users can report a public idea" on public.idea_reports
  for insert to authenticated with check (
    auth.uid() = reporter_id and review_status = 'pending' and reviewed_at is null
    and exists (select 1 from public.ideas where ideas.id = idea_id
      and ideas.is_public = true and ideas.user_id <> auth.uid()
      and ideas.moderation_status = 'visible')
  );

-- Existing canonical like/comment triggers already skip the idea owner. This
-- additional guard also suppresses self-notifications from older triggers that
-- populate actor_id, without changing notifications from other members.
create or replace function public.suppress_self_idea_notification()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.type in ('idea_like', 'idea_comment') and new.actor_id = new.user_id then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists suppress_self_idea_notification on public.notifications;
create trigger suppress_self_idea_notification before insert on public.notifications
  for each row execute function public.suppress_self_idea_notification();
