# Student order history

The student dashboard now includes a single **History** button in the top navigation. The larger duplicate My Order History bar has been removed.

## Student summary

- Total number of orders
- Total confirmed amount spent
- Confirmed online payments
- Confirmed COD payments

## Each order shows

- Order date and time
- Delivery hostel
- Food items and quantities
- Total amount
- Online or COD payment mode
- Payment pending or paid status
- Current order status: received, preparing, out for delivery or delivered
- Special instructions, when provided

The History button remains available even when the shop is closed, allowing students to review older purchases outside service hours.

Spending totals include only payments confirmed by the owner. No Supabase SQL update is required because students already have secure access to their own cloud orders through existing Row Level Security policies.
