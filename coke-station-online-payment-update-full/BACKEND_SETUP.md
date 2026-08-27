# Phone number and password student backend

The student account flow uses **Supabase Phone + Password Auth**. The app does not ask for an email address and does not use OTP verification.

## Student flow

1. Student registers with full name, 10-digit Indian mobile number, password, and password confirmation.
2. Supabase stores the name and phone number in the student account.
3. Supabase securely hashes the password; password text is never stored or exposed.
4. The student is logged in immediately after registration.
5. Future login uses mobile number and password.
6. Supabase persists the session, so reopening the app restores the student's login automatically.

## Required one-time Supabase setting

Phone signup must still be enabled because the phone number is the login identifier. OTP and an SMS provider are not required when phone confirmation is disabled.

1. Open the Supabase dashboard for project `mhzowfiofnpbsysfnvpf`.
2. Go to **Authentication → Sign In / Providers → Phone**.
3. Turn on **Enable Phone provider / Enable Phone signups**.
4. Turn off **Phone confirmations** so registration does not request an OTP.
5. Save the settings.
6. You do not need to configure Twilio for this phone-plus-password flow.
7. Optionally disable the Email provider because this app does not use it.

The current public project settings report that Phone signups are disabled. Application code cannot safely change this dashboard setting because it requires project-owner credentials.

## Security

- Passwords are handled and securely hashed by Supabase Auth.
- The application never stores plain password text.
- Phone numbers are normalized to Indian E.164 format: `+91XXXXXXXXXX`.
- The previous browser-only student account list is deleted on startup.

Without phone verification, a user could register a mobile number they do not own. Use SMS OTP verification later if proof of number ownership becomes important.

## Run locally

```bash
npm install
npm run dev
```

Then open `http://localhost:8443`.

## Validation

```bash
npm run typecheck
npm run build
```

## Scope note

Student registration, login, and sessions use the backend. Orders are still kept only in React state, and the owner PIN remains in frontend code; those are separate backend tasks.
