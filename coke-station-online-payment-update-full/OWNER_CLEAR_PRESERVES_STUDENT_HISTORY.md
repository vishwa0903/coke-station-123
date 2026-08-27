# Owner clear does not delete Student History

Owner History and Student History are now separated.

## Owner behavior

- **Clear History** immediately removes records from the owner dashboard.
- The red X removes only the selected owner history record.
- If the shop is open, clearing all owner history starts a fresh empty owner session.

## Student behavior

- Student order records are not deleted when the owner clears history.
- Students continue to see what they ordered, the order time, amount, payment mode and status.
- Student spending totals remain available.

## Implementation

Orders are hidden from the owner using `owner_history_hidden_at` instead of being physically deleted. Student Row Level Security access continues to return each student's own complete history.

## Supabase update required

Run the newest `SUPABASE_ORDERS_SETUP.sql` or the smaller `FIX_PRESERVE_STUDENT_HISTORY.sql` migration in Supabase SQL Editor.
