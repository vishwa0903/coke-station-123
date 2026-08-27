-- Coke Station shared cloud orders backend
-- Run this entire file once in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.coke_orders (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references auth.users(id) on delete cascade,
  hostel text not null check (char_length(hostel) between 1 and 80),
  student_name text not null check (char_length(student_name) between 1 and 100),
  student_phone text not null check (char_length(student_phone) between 10 and 20),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(10,2) not null check (total > 0 and total <= 10000),
  payment text not null check (payment in ('online', 'cod')),
  payment_reference text,
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'preparing', 'done', 'delivered')),
  amount_received numeric(10,2),
  created_at timestamptz not null default now()
);

-- Clearing owner history hides records only from the owner. Students keep
-- their own complete order history.
alter table public.coke_orders
  add column if not exists owner_history_hidden_at timestamptz;

create index if not exists coke_orders_student_user_id_idx
  on public.coke_orders(student_user_id);
create index if not exists coke_orders_created_at_idx
  on public.coke_orders(created_at);

alter table public.coke_orders enable row level security;

drop policy if exists "Students create their own orders" on public.coke_orders;
create policy "Students create their own orders"
on public.coke_orders
for insert
to authenticated
with check (auth.uid() = student_user_id);

drop policy if exists "Students read their own orders" on public.coke_orders;
create policy "Students read their own orders"
on public.coke_orders
for select
to authenticated
using (auth.uid() = student_user_id);

-- Students cannot update or delete orders directly. Owner operations are
-- performed by the two SECURITY DEFINER functions below after checking PIN.
revoke all on public.coke_orders from anon;
revoke update, delete on public.coke_orders from authenticated;
grant select, insert on public.coke_orders to authenticated;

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
    select *
    from public.coke_orders
    where owner_history_hidden_at is null
    order by created_at asc;
end;
$$;

create or replace function public.owner_export_coke_orders(p_pin text)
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
    select *
    from public.coke_orders
    order by created_at asc;
end;
$$;

create or replace function public.owner_update_coke_order(
  p_pin text,
  p_order_id uuid,
  p_status text default null,
  p_amount_received numeric default null
)
returns setof public.coke_orders
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  if p_status is not null and p_status not in ('new', 'preparing', 'done', 'delivered') then
    raise exception 'Invalid order status';
  end if;

  if p_amount_received is not null and (p_amount_received < 0 or p_amount_received > 10000) then
    raise exception 'Invalid received amount';
  end if;

  update public.coke_orders
  set
    status = coalesce(p_status, status),
    amount_received = coalesce(p_amount_received, amount_received)
  where id = p_order_id
    and owner_history_hidden_at is null;

  if not found then
    raise exception 'Order not found';
  end if;

  return query
    select * from public.coke_orders where id = p_order_id;
end;
$$;

revoke all on function public.owner_list_coke_orders(text) from public;
revoke all on function public.owner_export_coke_orders(text) from public;
revoke all on function public.owner_update_coke_order(text, uuid, text, numeric) from public;
grant execute on function public.owner_list_coke_orders(text) to anon, authenticated;
grant execute on function public.owner_export_coke_orders(text) to anon, authenticated;
grant execute on function public.owner_update_coke_order(text, uuid, text, numeric) to anon, authenticated;

-- Shared menu inventory. Students can read it; only PIN-protected owner
-- functions can add items or change stock availability.
create table if not exists public.coke_menu_items (
  id text primary key,
  name text not null check (char_length(name) between 1 and 100),
  emoji text not null default '🍽️' check (char_length(emoji) between 1 and 300),
  category text not null check (char_length(category) between 1 and 60),
  sizes jsonb not null check (jsonb_typeof(sizes) = 'array'),
  in_stock boolean not null default true,
  sort_order integer not null default 1000,
  created_at timestamptz not null default now()
);

alter table public.coke_menu_items enable row level security;
drop policy if exists "Everyone reads the Coke Station menu" on public.coke_menu_items;
create policy "Everyone reads the Coke Station menu"
on public.coke_menu_items
for select
to anon, authenticated
using (true);

revoke all on public.coke_menu_items from anon, authenticated;
grant select on public.coke_menu_items to anon, authenticated;

insert into public.coke_menu_items (id, name, emoji, category, sizes, sort_order)
values
  ('maggie', 'Maggie', '🍜', 'Maggie', '[{"label":"Regular","price":35}]'::jsonb, 10),
  ('cheese-maggie', 'Cheese Maggie', '🧀', 'Maggie', '[{"label":"Regular","price":40}]'::jsonb, 20),
  ('chicken-maggie', 'Chicken Maggie', '🍜', 'Maggie', '[{"label":"Regular","price":45}]'::jsonb, 30),
  ('cheese-chicken-maggie', 'Cheese Chicken Maggie', '🍜', 'Maggie', '[{"label":"Regular","price":50}]'::jsonb, 40),
  ('bread-omelette', 'Bread Omelette', '🍳', 'Eggs', '[{"label":"Regular","price":35}]'::jsonb, 50),
  ('double-omelette', 'Double Omelette', '🥚', 'Eggs', '[{"label":"Regular","price":25}]'::jsonb, 60),
  ('tea', 'Tea', '🍵', 'Hot Drinks', '[{"label":"Cup","price":10}]'::jsonb, 70),
  ('coffee', 'Coffee', '☕', 'Hot Drinks', '[{"label":"Cup","price":10}]'::jsonb, 80),
  ('double-coffee', 'Double Coffee', '☕', 'Hot Drinks', '[{"label":"Cup","price":20}]'::jsonb, 90),
  ('cold-coffee', 'Cold Coffee', '🥤', 'Hot Drinks', '[{"label":"Glass","price":25}]'::jsonb, 100),
  ('veg-sandwich', 'Veg Sandwich', '🥪', 'Sandwiches', '[{"label":"Regular","price":35}]'::jsonb, 110),
  ('paneer-sandwich', 'Paneer Sandwich', '🧀', 'Sandwiches', '[{"label":"Regular","price":40}]'::jsonb, 120),
  ('chicken-sandwich', 'Chicken Sandwich', '🥪', 'Sandwiches', '[{"label":"Regular","price":45}]'::jsonb, 130),
  ('lays', 'Lays', '🥔', 'Snacks', '[{"label":"Pack","price":40}]'::jsonb, 140),
  ('mad-angles', 'Mad Angles', '🔺', 'Snacks', '[{"label":"Pack","price":20}]'::jsonb, 150),
  ('milkmist', 'Malkmist Biscuit', '🍪', 'Snacks', '[{"label":"Small","price":20},{"label":"Large","price":50}]'::jsonb, 160),
  ('dark-fantasy', 'Dark Fantasy Biscuit', '🍫', 'Snacks', '[{"label":"Pack","price":30}]'::jsonb, 170),
  ('coke', 'Coke', '🥤', 'Cold Drinks', '[{"label":"250ml","price":20},{"label":"500ml","price":40}]'::jsonb, 180),
  ('sprite', 'Sprite', '/src/imports/imgbin_904daed808a2e97dee6e150ac6335f2c.png', 'Cold Drinks', '[{"label":"250ml","price":20},{"label":"500ml","price":40}]'::jsonb, 190),
  ('tata-glucose', 'Tata Glucose', '🧃', 'Cold Drinks', '[{"label":"Bottle","price":10}]'::jsonb, 200)
on conflict (id) do nothing;

create or replace function public.owner_set_coke_item_stock(
  p_pin text,
  p_item_id text,
  p_in_stock boolean
)
returns setof public.coke_menu_items
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  update public.coke_menu_items
  set in_stock = p_in_stock
  where id = p_item_id;

  if not found then
    raise exception 'Menu item not found';
  end if;

  return query select * from public.coke_menu_items where id = p_item_id;
end;
$$;

create or replace function public.owner_add_coke_menu_item(
  p_pin text,
  p_name text,
  p_emoji text,
  p_category text,
  p_size_label text,
  p_price numeric
)
returns setof public.coke_menu_items
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id text := 'item-' || substr(gen_random_uuid()::text, 1, 8);
  next_sort integer;
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;
  if length(trim(p_name)) < 1 or length(trim(p_name)) > 100 then
    raise exception 'Invalid item name';
  end if;
  if p_price <= 0 or p_price > 10000 then
    raise exception 'Invalid item price';
  end if;

  select coalesce(max(sort_order), 0) + 10 into next_sort from public.coke_menu_items;

  insert into public.coke_menu_items (id, name, emoji, category, sizes, in_stock, sort_order)
  values (
    new_id,
    trim(p_name),
    coalesce(nullif(trim(p_emoji), ''), '🍽️'),
    trim(p_category),
    jsonb_build_array(jsonb_build_object('label', coalesce(nullif(trim(p_size_label), ''), 'Regular'), 'price', p_price)),
    true,
    next_sort
  );

  return query select * from public.coke_menu_items where id = new_id;
end;
$$;

revoke all on function public.owner_set_coke_item_stock(text, text, boolean) from public;
revoke all on function public.owner_add_coke_menu_item(text, text, text, text, text, numeric) from public;
grant execute on function public.owner_set_coke_item_stock(text, text, boolean) to anon, authenticated;
grant execute on function public.owner_add_coke_menu_item(text, text, text, text, text, numeric) to anon, authenticated;

-- Shared shop open/closed state. Everyone may read the state, while only the
-- owner PIN function may change it.
create table if not exists public.coke_shop_status (
  id integer primary key check (id = 1),
  is_open boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.coke_shop_status enable row level security;
drop policy if exists "Everyone reads Coke Station status" on public.coke_shop_status;
create policy "Everyone reads Coke Station status"
on public.coke_shop_status
for select
to anon, authenticated
using (true);

revoke all on public.coke_shop_status from anon, authenticated;
grant select on public.coke_shop_status to anon, authenticated;

insert into public.coke_shop_status (id, is_open)
values (1, false)
on conflict (id) do nothing;

-- Each Shop Open -> Shop Closed period is one business history session, even
-- when it crosses midnight.
create table if not exists public.coke_shop_sessions (
  id uuid primary key default gen_random_uuid(),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  owner_history_hidden_at timestamptz,
  check (closed_at is null or closed_at >= opened_at)
);

alter table public.coke_shop_sessions
  add column if not exists owner_history_hidden_at timestamptz;

alter table public.coke_shop_sessions enable row level security;
revoke all on public.coke_shop_sessions from anon, authenticated;
create index if not exists coke_shop_sessions_opened_at_idx on public.coke_shop_sessions(opened_at);
create unique index if not exists coke_shop_one_open_session_idx
  on public.coke_shop_sessions ((closed_at is null))
  where closed_at is null;

alter table public.coke_orders
  add column if not exists shop_session_id uuid;
create index if not exists coke_orders_shop_session_id_idx
  on public.coke_orders(shop_session_id);

-- If the shop was already open when this migration was rerun, establish its
-- first cloud session without disturbing existing orders.
insert into public.coke_shop_sessions (opened_at)
select now()
where exists (select 1 from public.coke_shop_status where id = 1 and is_open = true)
  and not exists (select 1 from public.coke_shop_sessions where closed_at is null);

create or replace function public.assign_coke_order_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_session_id uuid;
begin
  if not coalesce((select is_open from public.coke_shop_status where id = 1), false) then
    raise exception 'Coke Station is closed';
  end if;

  select id into current_session_id
  from public.coke_shop_sessions
  where closed_at is null
  order by opened_at desc
  limit 1;

  if current_session_id is null then
    insert into public.coke_shop_sessions (opened_at)
    values (now())
    returning id into current_session_id;
  end if;

  new.shop_session_id := current_session_id;
  return new;
end;
$$;

drop trigger if exists assign_coke_order_session_trigger on public.coke_orders;
create trigger assign_coke_order_session_trigger
before insert on public.coke_orders
for each row execute function public.assign_coke_order_session();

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

-- Created here because opening the shop also resets the current dashboard shift.
create table if not exists public.coke_shop_settings (
  key text primary key,
  timestamp_value timestamptz not null
);

create or replace function public.owner_set_coke_shop_status(
  p_pin text,
  p_is_open boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  was_open boolean := false;
  changed_at timestamptz := now();
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  select is_open into was_open from public.coke_shop_status where id = 1;
  was_open := coalesce(was_open, false);

  if p_is_open and not was_open then
    update public.coke_shop_sessions
    set closed_at = changed_at
    where closed_at is null;

    insert into public.coke_shop_sessions (opened_at)
    values (changed_at);

    insert into public.coke_shop_settings (key, timestamp_value)
    values ('current_shift_started_at', changed_at)
    on conflict (key) do update set timestamp_value = excluded.timestamp_value;
  elsif not p_is_open and was_open then
    update public.coke_shop_sessions
    set closed_at = changed_at
    where closed_at is null;
  end if;

  insert into public.coke_shop_status (id, is_open, updated_at)
  values (1, p_is_open, changed_at)
  on conflict (id) do update
    set is_open = excluded.is_open, updated_at = excluded.updated_at;

  return p_is_open;
end;
$$;

revoke all on function public.owner_list_coke_shop_sessions(text) from public;
revoke all on function public.owner_set_coke_shop_status(text, boolean) from public;
grant execute on function public.owner_list_coke_shop_sessions(text) to anon, authenticated;
grant execute on function public.owner_set_coke_shop_status(text, boolean) to anon, authenticated;

-- Shared shift start: the Scratch button updates this timestamp. Dashboard
-- totals include only orders created after the latest shift start, so a shift
-- can run from 7 PM through 2 AM without being split at midnight.
create table if not exists public.coke_shop_settings (
  key text primary key,
  timestamp_value timestamptz not null
);

alter table public.coke_shop_settings enable row level security;
revoke all on public.coke_shop_settings from anon, authenticated;

insert into public.coke_shop_settings (key, timestamp_value)
values ('current_shift_started_at', now())
on conflict (key) do nothing;

create or replace function public.owner_get_coke_shift(p_pin text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  started_at timestamptz;
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  select timestamp_value into started_at
  from public.coke_shop_settings
  where key = 'current_shift_started_at';

  return started_at;
end;
$$;

create or replace function public.owner_start_coke_shift(p_pin text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  started_at timestamptz := now();
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  insert into public.coke_shop_settings (key, timestamp_value)
  values ('current_shift_started_at', started_at)
  on conflict (key) do update set timestamp_value = excluded.timestamp_value;

  -- Scratch splits history only while the shop is open. When closed, history
  -- remains stopped until Shop Open is pressed.
  if coalesce((select is_open from public.coke_shop_status where id = 1), false) then
    update public.coke_shop_sessions set closed_at = started_at where closed_at is null;
    insert into public.coke_shop_sessions (opened_at) values (started_at);
  end if;

  return started_at;
end;
$$;

revoke all on function public.owner_get_coke_shift(text) from public;
revoke all on function public.owner_start_coke_shift(text) from public;
grant execute on function public.owner_get_coke_shift(text) to anon, authenticated;
grant execute on function public.owner_start_coke_shift(text) to anon, authenticated;

-- Owner history clear functions hide records only from the owner dashboard.
-- Student order history remains intact. The current open session is protected
-- from individual X deletion.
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
  if exists (select 1 from public.coke_shop_sessions where id = p_session_id and closed_at is null) then
    raise exception 'The current open session cannot be deleted';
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

  select is_open into currently_open from public.coke_shop_status where id = 1;
  currently_open := coalesce(currently_open, false);

  -- Clear the owner view immediately without deleting students' order records.
  update public.coke_orders
  set owner_history_hidden_at = coalesce(owner_history_hidden_at, cleared_at)
  where owner_history_hidden_at is null;

  update public.coke_shop_sessions
  set
    closed_at = coalesce(closed_at, cleared_at),
    owner_history_hidden_at = coalesce(owner_history_hidden_at, cleared_at)
  where owner_history_hidden_at is null;

  -- If the shop is open, continue service with a brand-new empty owner session.
  if currently_open then
    insert into public.coke_shop_sessions (opened_at) values (cleared_at);
    insert into public.coke_shop_settings (key, timestamp_value)
    values ('current_shift_started_at', cleared_at)
    on conflict (key) do update set timestamp_value = excluded.timestamp_value;
  end if;

  return true;
end;
$$;

revoke all on function public.owner_delete_coke_shop_session(text, uuid) from public;
revoke all on function public.owner_delete_coke_legacy_history(text, date) from public;
revoke all on function public.owner_clear_coke_shop_history(text) from public;
grant execute on function public.owner_delete_coke_shop_session(text, uuid) to anon, authenticated;
grant execute on function public.owner_delete_coke_legacy_history(text, date) to anon, authenticated;
grant execute on function public.owner_clear_coke_shop_history(text) to anon, authenticated;

-- Confirm installation.
select 'Owner History clear now preserves Student History successfully' as result;
