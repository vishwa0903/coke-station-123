-- Run in Supabase SQL Editor.
-- Owner History will clear without deleting Student History.

alter table public.coke_orders
  add column if not exists owner_history_hidden_at timestamptz;

alter table public.coke_shop_sessions
  add column if not exists owner_history_hidden_at timestamptz;

create or replace function public.owner_list_coke_orders(p_pin text)
returns setof public.coke_orders
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  return query
    select * from public.coke_orders
    where owner_history_hidden_at is null
    order by created_at asc;
end;
$$;

create or replace function public.owner_list_coke_shop_sessions(p_pin text)
returns setof public.coke_shop_sessions
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  return query
    select * from public.coke_shop_sessions
    where owner_history_hidden_at is null
    order by opened_at asc;
end;
$$;

create or replace function public.owner_delete_coke_shop_session(
  p_pin text,
  p_session_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;
  if exists (
    select 1 from public.coke_shop_sessions
    where id = p_session_id and closed_at is null
  ) then
    raise exception 'The current open session cannot be cleared individually';
  end if;

  update public.coke_orders
  set owner_history_hidden_at = coalesce(owner_history_hidden_at, now())
  where shop_session_id = p_session_id;

  update public.coke_shop_sessions
  set owner_history_hidden_at = coalesce(owner_history_hidden_at, now())
  where id = p_session_id and closed_at is not null;

  return true;
end;
$$;

create or replace function public.owner_delete_coke_legacy_history(
  p_pin text,
  p_day date
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  update public.coke_orders
  set owner_history_hidden_at = coalesce(owner_history_hidden_at, now())
  where shop_session_id is null
    and owner_history_hidden_at is null
    and (created_at at time zone 'Asia/Kolkata')::date = p_day;

  return true;
end;
$$;

create or replace function public.owner_clear_coke_shop_history(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  currently_open boolean := false;
  cleared_at timestamptz := now();
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  select is_open into currently_open
  from public.coke_shop_status
  where id = 1;
  currently_open := coalesce(currently_open, false);

  update public.coke_orders
  set owner_history_hidden_at = coalesce(owner_history_hidden_at, cleared_at)
  where owner_history_hidden_at is null;

  update public.coke_shop_sessions
  set
    closed_at = coalesce(closed_at, cleared_at),
    owner_history_hidden_at = coalesce(owner_history_hidden_at, cleared_at)
  where owner_history_hidden_at is null;

  if currently_open then
    insert into public.coke_shop_sessions (opened_at)
    values (cleared_at);

    insert into public.coke_shop_settings (key, timestamp_value)
    values ('current_shift_started_at', cleared_at)
    on conflict (key) do update
      set timestamp_value = excluded.timestamp_value;
  end if;

  return true;
end;
$$;

revoke all on function public.owner_list_coke_orders(text) from public;
revoke all on function public.owner_list_coke_shop_sessions(text) from public;
revoke all on function public.owner_delete_coke_shop_session(text, uuid) from public;
revoke all on function public.owner_delete_coke_legacy_history(text, date) from public;
revoke all on function public.owner_clear_coke_shop_history(text) from public;

grant execute on function public.owner_list_coke_orders(text) to anon, authenticated;
grant execute on function public.owner_list_coke_shop_sessions(text) to anon, authenticated;
grant execute on function public.owner_delete_coke_shop_session(text, uuid) to anon, authenticated;
grant execute on function public.owner_delete_coke_legacy_history(text, date) to anon, authenticated;
grant execute on function public.owner_clear_coke_shop_history(text) to anon, authenticated;

select 'Owner clear now preserves Student History successfully' as result;
