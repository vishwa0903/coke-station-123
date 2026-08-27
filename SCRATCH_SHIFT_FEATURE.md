# Scratch / New Shift feature

The shop operates from approximately 7:00 PM until 2:00 AM. A calendar-day total would split one business shift at midnight, so the owner dashboard now uses a manual shift start timestamp.

## How it works

1. At the beginning of the shop shift, the owner clicks **Scratch**.
2. A confirmation message explains what will reset.
3. After confirmation, the dashboard immediately returns these current-shift values to zero:
   - Shift Orders
   - Online Received
   - COD Received
   - Grand Total
   - Active shift order list
4. New orders placed after Scratch are counted in the new shift.
5. The shift may continue past midnight to 2:00 AM without resetting automatically.
6. Previous orders and revenue remain safely available through **History**.

## Supabase update required

Run the updated `SUPABASE_ORDERS_SETUP.sql` again in Supabase SQL Editor. It is safe to run again. The updated SQL adds cloud-backed shift settings and the owner functions used by the Scratch button.

The shift start is stored in Supabase, so it survives reloads and is shared by owner devices.
