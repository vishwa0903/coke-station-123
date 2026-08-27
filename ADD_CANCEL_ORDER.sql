-- ═══════════════════════════════════════════════════════════════════
-- Coke Station: allow owner to CANCEL an order (payment not received)
-- Run this once in Supabase SQL Editor.
-- ═══════════════════════════════════════════════════════════════════

-- 1. Allow the new 'cancelled' status on orders
alter table public.coke_orders drop constraint if exists coke_orders_status_check;
alter table public.coke_orders add constraint coke_orders_status_check
  check (status in ('new', 'preparing', 'done', 'delivered', 'cancelled'));

-- 2. Update the owner order-update function to accept 'cancelled'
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

  if p_status is not null and p_status not in ('new', 'preparing', 'done', 'delivered', 'cancelled') then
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

revoke all on function public.owner_update_coke_order(text, uuid, text, numeric) from public;
grant execute on function public.owner_update_coke_order(text, uuid, text, numeric) to anon, authenticated;

select 'Cancel order feature enabled successfully' as result;
