# History clear controls

The Owner Dashboard Sales History now includes two deletion controls.

## Clear History

- The red **Clear History** button immediately and permanently removes all orders and every history session.
- It works whether the shop is open or closed.
- If the shop is open, the backend creates a fresh empty session automatically so service can continue.
- A confirmation dialog appears before deletion, but there is no Undo or countdown.

## Delete one history record

- Every completed session and Previous Orders card has a red **X** button.
- Pressing X deletes only that selected history record and its orders.
- The current open session does not show an X button.
- A confirmation dialog identifies the selected session before permanent deletion.

## Supabase update required

Run the newest `SUPABASE_ORDERS_SETUP.sql` again. It adds PIN-protected functions for clearing all completed history and deleting one selected history record.

History deletion is permanent and cannot be undone.
