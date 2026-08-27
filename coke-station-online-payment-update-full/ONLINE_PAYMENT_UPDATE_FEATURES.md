# Online Payment Update + Delivery-time Payment

New features in this build:

## 1. Owner Dashboard → ⋮ → 💳 Online Payment Update
- **UPI Update** — add / edit the food stall UPI ID. Shows the currently saved UPI ID and saves the new one.
- **QR Code Update** — upload the food stall UPI QR code, see a preview, replace it, and save.

## 2. Delivery Partner — COD delivery payment
When the Delivery Partner opens a Cash-on-Delivery order and taps **Mark as Delivered**, the order is NOT marked delivered right away. Two options appear first:

- **💵 Cash Received** — enter the exact cash amount → Payment Method = Cash, Payment Status = Paid → then Complete Mark as Delivered.
- **📱 Pay Online** — opens a payment screen showing the stall's latest QR code + UPI ID + amount. The student scans the QR with GPay/PhonePe/Paytm. After confirming payment → Payment Method = UPI/Online, Payment Status = Paid → then Complete Mark as Delivered.

## 3. QR display rule
The QR code is shown ONLY on the Delivery Partner Pay Online screen. It is never shown on the Student Dashboard.

## Backend (Supabase SQL) — REQUIRED ONE TIME
Run this file once in Supabase → SQL Editor → New query:
- **ONLINE_PAYMENT_UPDATE.sql**

Expected result:
```
Online Payment Update + Delivery-time payment enabled successfully
```
It creates:
- `coke_shop_payment_settings` table (UPI ID + QR code)
- `delivery_payment_method` / `delivery_payment_status` columns on `coke_orders`
- Functions: `owner_get_shop_payment_settings`, `owner_update_shop_payment_settings`, `owner_complete_coke_delivery_payment`

## Student Dashboard
Untouched. Student online payments still use the app's built-in UPI ID.
