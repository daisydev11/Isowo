# Isowo

Isowo is a web app for small businesses: sales, stock, customers, staff, expenses and reports. This repository holds the app (React, TypeScript, Vite) and its database (Supabase / PostgreSQL).

Live app: https://isowo-theta.vercel.app
Supabase project: https://dwkyedqtbpsvmhhbewwh.supabase.co

## The two modes

The app decides how to store data when it is built, from two environment values.

| Mode | When | Where data lives | Emails |
| --- | --- | --- | --- |
| **Demo** | `VITE_SUPABASE_URL` or the key is missing | In the visitor's own browser | None. The code screens accept any 6 digits. |
| **Online** | Both values are set | In Supabase | Real: verification codes, password reset, invitations, receipts |

Nothing else changes between the two. Every screen is the same.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
npm run dev            # opens on http://localhost:5173, in demo mode
```

To run it against Supabase, copy `.env.example` to `.env.local`, paste the public key into `VITE_SUPABASE_ANON_KEY`, and run `npm run dev` again.

Other commands:

```bash
npm run build          # the production build (what Vercel runs)
npm run build:preview  # a self-contained demo build that works from any folder
npm run typecheck
supabase/tests/run.sh  # database tests (needs PostgreSQL 16 installed)
```

## Connect the Supabase project

Do these five steps in order. Steps 1, 2 and 4 are clicks in a browser. Step 3 needs a terminal.

### 1. Create the database

1. Open the Supabase dashboard > **SQL Editor** > **New query**.
2. Open `supabase/all_migrations.sql` in this repository, copy all of it, paste it in, press **Run**.
3. Wait for "Success". It is safe to run a second time.

That one file is every file in `supabase/migrations` in order, plus the "Load sample data" function.

### 2. Set up sign-in and the emails Supabase sends

In the dashboard, under **Authentication**. Menu names move from time to time; the setting names are stable.

**Sign In / Providers > Email**

| Setting | Value |
| --- | --- |
| Confirm email | **On**. Required: staff join by confirming the address they were invited on. |
| Secure email change | On |
| Email OTP length | 6 |
| Email OTP expiration | 3600 seconds. The emails say "60 minutes"; change both together. |
| Minimum password length | 8 |
| Password requirements | Lowercase, uppercase, digits and symbols |

**Sign In / Providers > Phone:** leave **off**. Phone sign-in needs an SMS provider, which has not been chosen. The app hides the Phone tab until then.

**URL Configuration**

- Site URL: `https://isowo-theta.vercel.app`
- Redirect URLs, one per line:
  - `https://isowo-theta.vercel.app/auth/login`
  - `https://isowo-theta.vercel.app/auth/reset-password`
  - `http://localhost:5173/auth/login`
  - `http://localhost:5173/auth/reset-password`

**Email Templates.** For each row, open the template, replace the subject, and replace the body with the whole contents of the file.

| Template in the dashboard | Subject | Body file |
| --- | --- | --- |
| Confirm signup | `{{ .Token }} is your Isowo verification code` | `supabase/templates/confirmation.html` |
| Reset password | `Reset your Isowo password` | `supabase/templates/recovery.html` |
| Invite user | `You have been invited to Isowo` | `supabase/templates/invite.html` |
| Change email address | `Confirm your new Isowo email address` | `supabase/templates/email_change.html` |
| Magic link | `{{ .Token }} is your Isowo login code` | `supabase/templates/magic_link.html` |
| Reauthentication | `{{ .Token }} is your Isowo confirmation code` | `supabase/templates/reauthentication.html` |

The `.txt` file beside each template is the same email in plain text. Supabase Auth sends HTML only, so the `.txt` files are for reference and for any provider that asks for a text version.

**Email > SMTP Settings.** Supabase's built-in sender allows only a few emails an hour, so sign-up codes must go through Resend:

| Field | Value |
| --- | --- |
| Enable custom SMTP | On |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | Your Resend API key (starts with `re_`) |
| Sender email | `onboarding@resend.dev` until you have a domain (see "Email and the Resend sandbox") |
| Sender name | `Isowo` |

Then, under **Rate Limits**, raise "emails per hour" to a figure your Resend plan allows. Before launch, turn on CAPTCHA under **Attack Protection**.

Engineers can push the same settings from `supabase/config.toml` with `npx supabase config push` instead of clicking.

### 3. Deploy the email function

The app's own emails (welcome, staff invitation, password changed, payslip ready, low-stock alert, trial ending, customer receipt) are sent by one small server function, `supabase/functions/send-email`.

```bash
npx supabase login
npx supabase link --project-ref dwkyedqtbpsvmhhbewwh
npx supabase secrets set RESEND_API_KEY=re_your_key_here
npx supabase secrets set APP_URL=https://isowo-theta.vercel.app
npx supabase functions deploy send-email
```

`EMAIL_FROM` is optional. Left unset, the function sends from `Isowo <onboarding@resend.dev>`.

### 4. Tell Vercel where Supabase is

Vercel > the Isowo project > **Settings > Environment Variables**. Add both for Production and Preview, then redeploy:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://dwkyedqtbpsvmhhbewwh.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | The public key: `sb_publishable_...` (Project Settings > API Keys) |

`VITE_SUPABASE_PUBLISHABLE_KEY` is accepted as another name for the same key. Set one, not both.

The public key is safe in a browser. The **secret** key (`sb_secret_...`) and the **service-role** key are not: never put them in Vercel variables that start with `VITE_`, and never in this repository.

### 5. Check it

1. Open the live app and create an account with the email address of your Resend account.
2. A 6-digit code arrives by email. Type it in. You land on the dashboard and a welcome email follows.
3. Log out, choose "I forgot my password", and check the reset code arrives.

If sign-up says the database has not been prepared, step 1 did not finish. If no email arrives, see the next section.

## Email and the Resend sandbox

There is no domain yet, so Resend runs in its sandbox:

- The sender is `onboarding@resend.dev`.
- **Resend delivers only to the email address that owns the Resend account.** Codes, invitations and receipts sent to anyone else are refused by Resend.

So today the owner can sign up and test everything with their own address, and nobody else can. Staff invitations and customer receipts need a domain.

**When you have a domain**

1. Resend > **Domains** > add the domain and create the DNS records it lists. Wait for "Verified".
2. Supabase > Authentication > Email > SMTP Settings: change **Sender email** to an address on that domain, such as `no-reply@your-domain`.
3. In a terminal: `npx supabase secrets set EMAIL_FROM="Isowo <no-reply@your-domain>"`. No redeploy is needed.

**Where the Resend API key must be.** Two places, and nowhere else:

1. Supabase Edge Function secret named `RESEND_API_KEY` (step 3 above, or dashboard > Edge Functions > Secrets).
2. Supabase Auth SMTP password (step 2 above).

It does not go in Vercel, in `.env` files that Vite reads, or in this repository.

## Decisions still open

| Decision | Who | Effect until decided |
| --- | --- | --- |
| A domain for email | Owner | Email reaches only the owner's own address |
| SMS provider | Owner | Log in with a phone number stays hidden |
| What happens when the 14-day trial ends (grace, lock or free plan) | Owner | Nothing is blocked; the 7-day grace week on the Billing page is a placeholder |
| Payment provider and plan prices | Owner | The Billing page takes no money; plans cannot be changed in online mode |
| How many days before trial end the reminder is sent | Owner | 3 days |

## For engineers

**Layout**

```
src/lib/supabase.ts            client, and the switch between the two modes
src/services/index.ts          the one import point; picks local or remote per build
src/services/local/            browser-stored implementation (demo mode)
src/services/remote/           Supabase implementation, same names and signatures
supabase/migrations/           0001-0016, run in order
supabase/all_migrations.sql    generated: all of the above in one file
supabase/functions/send-email  product emails (Deno)
supabase/templates/            Supabase Auth email templates
supabase/tests/                database tests, 1,093 checks
```

**Service layer.** `src/services/local/index.ts` exports `localApi` and the type `ServiceApi = typeof localApi`. `src/services/remote/index.ts` exports `remoteApi: ServiceApi`, so a missing or mistyped remote function fails `tsc`. Pages and hooks import from `@/services` only.

**How remote differs from local**

- Business and store ids come from `remote/context.ts` and are passed to every call. The database checks access each time.
- `logoUrl`, `imageUrl` and `receiptUrl` still receive a data URL from the forms. The remote service uploads it to the private bucket at `<business_id>/...`, stores the path and returns a signed URL (cached for an hour). Replacing or clearing a file deletes the old one.
- Prices are read by the database. `CartLineInput.unitPrice` is ignored.
- Stock cannot go below zero: `insufficient_stock` comes back in the error's `details` and becomes `ServiceError.code`. `remote/core.ts` maps every database error.
- Sale drafts and register shifts are tables. Both modes reach them through `listSaleDrafts`, `saveSaleDraft`, `openRegisterShift` and friends.
- `createStaff` always creates an `invite_pending` record and emails an invitation. The person signs up with that address, confirms it, and accepts on `/auth/join`.
- `updateBusiness({ plan })` is refused: `subscriptions` is written by the service role only.
- Void and return need the `void-sale` permission.

**Emails.** The browser sends ids only (`supabase/functions/send-email/types.ts`). `public.prepare_email` (migration 0015) decides whether the caller may cause the email, who receives it, what it says and whether it has gone already, and writes `email_log`. Add a provider by implementing `EmailProvider` in `providers/`.

**Adding a migration.** Number it 0017 or later. Then run `supabase/build_all_migrations.sh`; the tests fail if `all_migrations.sql` is stale. If you ever re-run `0013_grants.sql`, run `0016_grants_additions.sql` straight after: 0013 takes every function grant away and restores only its own list.

**Local Supabase stack**

```bash
npx supabase start     # needs Docker; applies migrations and seed.sql
cp supabase/functions/.env.example supabase/functions/.env   # then choose the smtp lines for the mail catcher
```

Caught emails show at http://127.0.0.1:54324. Run the app against it with `VITE_SUPABASE_URL=http://127.0.0.1:54321` and the key `supabase start` prints.

**Known limits**

- The sign-in throttle (5 failures in 15 minutes) guards the form. A caller who talks to Supabase Auth directly skips it; Supabase's own rate limits and CAPTCHA are the real limit.
- The trial-ending and low-stock emails are requested when someone uses the app. A scheduled job would reach an owner who does not open the app that week.
- Emailed links can be opened by mail scanners, which uses up the one-time code. The sign-up email carries a code and no link for that reason; the reset email carries both.
- `supabase/config.toml` targets PostgreSQL 17. The database tests run on 16. Both pass.
