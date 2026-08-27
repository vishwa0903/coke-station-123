-- Coke Station: Online Payment Update (UPI ID + QR code) & delivery-time payment
-- Run this entire file once in Supabase Dashboard -> SQL Editor -> New query.

-- 1) Owner payment settings (UPI ID + QR code) — single row id = 1.
--    The owner edits these in Owner Dashboard -> ⋮ -> Online Payment Update.
create table if not exists public.coke_shop_payment_settings (
  id integer primary key check (id = 1),
  upi_id text,
  qr_code text,
  updated_at timestamptz not null default now()
);

alter table public.coke_shop_payment_settings enable row level security;
revoke all on public.coke_shop_payment_settings from anon, authenticated;

-- Seed with the current UPI ID so the delivery payment screen works right away.
insert into public.coke_shop_payment_settings (id, upi_id)
values (1, 'vishwashanmugam09032008@okaxis')
on conflict (id) do nothing;

-- 2) Order columns for delivery-time payment method & status.
alter table public.coke_orders
  add column if not exists delivery_payment_method text;
alter table public.coke_orders
  add column if not exists delivery_payment_status text;

alter table public.coke_orders drop constraint if exists coke_orders_delivery_payment_method_check;
alter table public.coke_orders add constraint coke_orders_delivery_payment_method_check
  check (delivery_payment_method is null or delivery_payment_method in ('cash', 'upi'));

alter table public.coke_orders drop constraint if exists coke_orders_delivery_payment_status_check;
alter table public.coke_orders add constraint coke_orders_delivery_payment_status_check
  check (delivery_payment_status is null or delivery_payment_status = 'paid');

-- 3) Owner reads the saved payment settings (PIN protected).
create or replace function public.owner_get_shop_payment_settings(p_pin text)
returns table (upi_id text, qr_code text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;

  return query
    select s.upi_id, s.qr_code
    from public.coke_shop_payment_settings s
    where s.id = 1;
end;
$$;

-- 4) Owner saves the payment settings.
create or replace function public.owner_update_shop_payment_settings(
  p_pin text,
  p_upi_id text,
  p_qr_code text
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
  if p_upi_id is not null and length(trim(p_upi_id)) > 200 then
    raise exception 'UPI ID is too long';
  end if;
  if p_qr_code is not null and length(p_qr_code) > 2000000 then
    raise exception 'QR code image is too large';
  end if;

  insert into public.coke_shop_payment_settings (id, upi_id, qr_code, updated_at)
  values (1, nullif(trim(p_upi_id), ''), nullif(p_qr_code, ''), now())
  on conflict (id) do update
    set upi_id = nullif(trim(excluded.upi_id), ''),
        qr_code = nullif(excluded.qr_code, ''),
        updated_at = now();
  return true;
end;
$$;

-- 5) Owner records a delivery-time payment (cash or UPI) on a COD order.
--    This sets Payment Method, Payment Status = Paid and the received amount.
create or replace function public.owner_complete_coke_delivery_payment(
  p_pin text,
  p_order_id uuid,
  p_payment_method text,
  p_amount numeric
)
returns setof public.coke_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  order_total numeric;
begin
  if p_pin is distinct from 'coke123' then
    raise exception 'Invalid owner PIN';
  end if;
  if p_payment_method not in ('cash', 'upi') then
    raise exception 'Invalid payment method';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000 then
    raise exception 'Invalid payment amount';
  end if;

  select total into order_total
  from public.coke_orders
  where id = p_order_id and owner_history_hidden_at is null;
  if order_total is null then
    raise exception 'Order not found';
  end if;
  if p_amount <> order_total then
    raise exception 'Amount must equal the order total';
  end if;

  update public.coke_orders
  set delivery_payment_method = p_payment_method,
      delivery_payment_status = 'paid',
      amount_received = p_amount
  where id = p_order_id and owner_history_hidden_at is null;

  return query select * from public.coke_orders where id = p_order_id;
end;
$$;

revoke all on function public.owner_get_shop_payment_settings(text) from public;
revoke all on function public.owner_update_shop_payment_settings(text, text, text) from public;
revoke all on function public.owner_complete_coke_delivery_payment(text, uuid, text, numeric) from public;
grant execute on function public.owner_get_shop_payment_settings(text) to anon, authenticated;
grant execute on function public.owner_update_shop_payment_settings(text, text, text) to anon, authenticated;
grant execute on function public.owner_complete_coke_delivery_payment(text, uuid, text, numeric) to anon, authenticated;

-- Confirm installation.
select 'Online Payment Update + Delivery-time payment enabled successfully' as result;
