# Delivery details and Call Student feature

## Owner dashboard changes

- Removed the separate **Out for Delivery** summary/popup from the top of the dashboard.
- Ready orders remain inside **Current Shift Orders**.
- Every current-shift order card shows:
  - Hostel
  - Student name
  - Student phone number
  - Payment mode
  - Order date and time
  - Order amount
- Every active current-shift order includes a clearly visible **Call Student** button while it is New, Preparing or Ready.
- When an order is marked **Ready**, a Delivery Details panel also appears inside that order card.
- On a phone, **Call Student** opens the dialer with the student's number.
- After the owner marks the order **Delivered**, the call actions disappear and the top action changes to a faded **Delivered** label.
- Navigation and delivery controls remain in the same current-shift order card.

No Supabase SQL update is required for this feature because student phone numbers are already stored with orders.
