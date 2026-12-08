-- Run after profiles.sql and public_profiles.sql in the Supabase SQL editor.
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester_id <> recipient_id)
);

create unique index if not exists friend_requests_pair_idx
  on public.friend_requests (least(requester_id, recipient_id), greatest(requester_id, recipient_id));
alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from anon, authenticated;

-- The functions expose only the profile name and relationship of participants.
create or replace function public.list_friend_connections()
returns table (id uuid, user_id uuid, display_name text, status text, direction text)
language sql security definer set search_path = public
as $$
  select f.id, p.id, p.display_name, f.status,
    case when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end
  from public.friend_requests f
  join public.profiles p on p.id = case when f.requester_id = auth.uid() then f.recipient_id else f.requester_id end
  where auth.uid() is not null and auth.uid() in (f.requester_id, f.recipient_id)
  order by f.created_at desc;
$$;

create or replace function public.search_friend_profiles(p_query text)
returns table (id uuid, display_name text)
language sql security definer set search_path = public
as $$
  select p.id, p.display_name from public.profiles p
  where auth.uid() is not null and p.id <> auth.uid() and p.is_public = true
    and length(trim(coalesce(p_query, ''))) >= 2
    and position(lower(trim(p_query)) in lower(p.display_name)) > 0
  order by p.display_name, p.id limit 30;
$$;

create or replace function public.send_friend_request(p_recipient_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if p_recipient_id = auth.uid() or not exists (
    select 1 from public.profiles where id = p_recipient_id and is_public = true
  ) then raise exception 'This member is not available.'; end if;
  insert into public.friend_requests (requester_id, recipient_id)
  values (auth.uid(), p_recipient_id)
  on conflict do nothing;
  if not found then raise exception 'A friend request or friendship already exists.'; end if;
end;
$$;

create or replace function public.respond_friend_request(p_request_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if p_accept is null then raise exception 'Choose whether to accept or decline.'; end if;
  if p_accept then
    update public.friend_requests set status = 'accepted'
    where id = p_request_id and recipient_id = auth.uid() and status = 'pending';
  else
    delete from public.friend_requests
    where id = p_request_id and recipient_id = auth.uid() and status = 'pending';
  end if;
  if not found then raise exception 'Friend request not found.'; end if;
end;
$$;

create or replace function public.remove_friend_connection(p_request_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  delete from public.friend_requests where id = p_request_id
    and (status = 'accepted' and auth.uid() in (requester_id, recipient_id)
      or status = 'pending' and requester_id = auth.uid());
  if not found then raise exception 'Friend connection not found.'; end if;
end;
$$;

revoke all on function public.list_friend_connections() from public, anon;
revoke all on function public.search_friend_profiles(text) from public, anon;
revoke all on function public.send_friend_request(uuid) from public, anon;
revoke all on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke all on function public.remove_friend_connection(uuid) from public, anon;
grant execute on function public.list_friend_connections() to authenticated;
grant execute on function public.search_friend_profiles(text) to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend_connection(uuid) to authenticated;
