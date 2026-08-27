# History follows Shop Open and Shop Closed

Sales History is now based on business sessions instead of calendar dates.

## Behavior

1. When the owner presses **Shop Open**, Supabase creates a new shop session and current-shift counters start from zero.
2. Orders placed while open are attached to that session.
3. The session continues through midnight, so a 7:00 PM–2:00 AM shift remains one history record.
4. When the owner presses **Shop Closed**, the current history session receives a closing time and stops.
5. While closed, students cannot place orders and no history session is running.
6. The next time the owner presses **Shop Open**, a completely new history session begins.

Each completed History card shows:

- Shop opened date and time
- Shop closed date and time
- Number of orders
- Online amount received
- COD amount received
- Grand total
- Pending count

Older orders created before this feature appear under **Previous Orders** so they are not lost.

## Required Supabase update

Run the latest `SUPABASE_ORDERS_SETUP.sql` again in Supabase SQL Editor. It adds shop-session storage, links new orders to the current session, and blocks backend order insertion while the shop is closed.
