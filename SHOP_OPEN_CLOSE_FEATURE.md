# Shop Open / Close control

The owner dashboard now includes a cloud-synchronized shop status button.

## Owner behavior

- **Shop Closed** appears in red when ordering is disabled.
- The owner taps it and confirms **Open Shop** when the night service begins.
- **Shop Open** appears in green while students may browse and order.
- At closing time, the owner taps it and confirms **Close Shop**.
- Opening starts a new Sales History session and resets current-shift counters.
- Closing stops that History session. No session runs while the shop is closed.

## Student behavior

- When the shop is open, students see the normal menu and checkout.
- When the owner closes the shop, all logged-in student devices automatically switch to a Shop Closed screen within approximately 2.5 seconds.
- Students cannot browse the menu or place an order while closed.
- The closed screen automatically changes back to the menu when the owner reopens the shop.
- The expected schedule, approximately 7:00 PM to 2:00 AM, is displayed on the closed screen.

## Supabase update required

Run the updated `SUPABASE_ORDERS_SETUP.sql` again in Supabase SQL Editor. The script adds the shared `coke_shop_status` table and PIN-protected owner status function. It is safe to rerun and does not delete orders, history, menu items or shift records.

The first installation defaults the shop to **Closed**. The owner must press **Shop Closed → Open Shop** before students can order.
