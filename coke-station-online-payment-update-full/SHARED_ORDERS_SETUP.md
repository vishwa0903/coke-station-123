# Shared Supabase orders backend

## Problem fixed

The original app kept orders in each browser's React memory. An order placed on a student's phone could therefore appear only on that phone, not on the owner's laptop.

This version stores every order in the shared Supabase cloud database:

- All student devices write to the same `coke_orders` table.
- The owner dashboard reads all orders through a protected database function.
- Student and owner screens synchronize every 2 seconds.
- Multiple students' orders appear together in the owner dashboard.
- Owner status and payment-confirmation changes appear on each student's device.
- Orders survive reloads, app restarts, different tunnels, and different devices.
- Row Level Security lets students read only their own orders.

## Required one-time setup

1. Open the Supabase project dashboard:

```text
https://supabase.com/dashboard/project/mhzowfiofnpbsysfnvpf
```

2. Select **SQL Editor** in the left sidebar.
3. Select **New query**.
4. Open `SUPABASE_ORDERS_SETUP.sql` from this project.
5. Copy the entire SQL file and paste it into the query editor.
6. Click **Run**.
7. Confirm the result says:

```text
Coke Station orders, Menu, Shop Sessions and History controls installed successfully
```

This step creates the table, indexes, student security policies, and owner functions.

## Testing

1. Start this project on the Mac.
2. Start a Cloudflare tunnel.
3. Open the app on the owner's laptop and student phones.
4. A student places an order.
5. The order should appear on the owner dashboard within approximately 2 seconds without reloading.
6. Orders from multiple students appear in the same dashboard.

Because orders are stored in Supabase, the laptop and phones may use localhost, a Cloudflare URL, or different browser sessions and still see the same cloud data.

## Owner PIN

The current owner PIN is `coke123`, matching the existing app. Before a public launch, replace this with a stronger secret in both `src/App.tsx` and `SUPABASE_ORDERS_SETUP.sql`, then rerun the SQL functions.
