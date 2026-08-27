# Direct UPI payment — instant pending order flow

The app sends online payments directly to:

```text
vishwashanmugam09032008@okaxis
```

Verify that this is your real merchant UPI ID before accepting live orders.

## Student flow

1. Student selects **Pay Online** at checkout.
2. The app displays the exact payable amount, UPI ID, and a unique order reference.
3. Student taps Google Pay, PhonePe, Paytm, or another installed UPI app.
4. The app immediately creates the order with **Payment pending** status before opening the UPI app.
5. Student completes payment in the UPI app. They do not need to return, type a UTR, upload a screenshot, or press another confirmation button.

## Owner flow

1. The owner sees the pending order, expected amount, order reference, student name, phone, and order time.
2. The owner checks the actual bank statement or merchant UPI application.
3. Only after confirming that the expected amount arrived does the owner press **Payment Received — Accept Order**.
4. The payment then counts toward Online Received and the order can be prepared.

## Important limitation

Direct UPI does not give this app a secure automatic payment-success callback. Removing the student's UTR step therefore shifts verification to the owner. A student who opens a UPI app but abandons payment will still create an unpaid pending order. The owner must ignore that order until money appears.

- Never prepare a pending online order before checking the receiving account.
- The app never asks for or stores a UPI PIN or OTP.
- Check the receiver and amount before entering a UPI PIN.

## Changing the UPI ID

Edit this line in `src/App.tsx`:

```ts
const UPI_ID = 'vishwashanmugam09032008@okaxis'
```

Only enter the public merchant UPI ID. Never enter a UPI PIN, bank password, OTP, Twilio secret, or Supabase service-role key in frontend code.

## Current scope

The direct payment interface and owner verification flow are implemented. Orders are still held in React state, as in the original app. For students and the owner to use different devices reliably, orders and payment status must also be moved to a shared backend database in a separate update.
