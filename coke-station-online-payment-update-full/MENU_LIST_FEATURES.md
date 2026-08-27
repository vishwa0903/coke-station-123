# Owner Menu List and stock control

The owner dashboard now has a **Menu List** button.

## Owner features

- View every food item with category, serving size, price and current availability.
- Mark an item **Out of Stock** or return it to **Available** with one button.
- See counts of available and out-of-stock items.
- Add a new food item with:
  - Item name
  - Emoji
  - Category
  - Size / serving label
  - Price
- Menu changes are stored in Supabase and synchronized to student devices approximately every 3 seconds.

## Student experience

- Out-of-stock items remain visible but are clearly marked **OUT OF STOCK**.
- Students cannot add unavailable items to the cart.
- If an owner marks an item out of stock while it is in an open cart, the item is removed from that cart.
- New owner-added food items automatically appear in the student menu.

## Required Supabase update

Run the updated `SUPABASE_ORDERS_SETUP.sql` again in the Supabase SQL Editor. It is safe to rerun and will not delete order history, shift history, stock choices or owner-added menu items.
