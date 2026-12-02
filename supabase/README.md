# Isowo database (Supabase / PostgreSQL)

This folder is the whole backend for Isowo: tables, security rules and server functions, as SQL. The React app does not use it yet. The app still keeps its data in the browser; the last section of this file maps every function in `src/services` to the table or function that replaces it.

Tested on PostgreSQL 16 on 2 December 2026: 982 checks pass, 0 fail (`tests/run.sh`).

## What is here

| Path | What it is |
| --- | --- |
| `migrations/0001`–`0013` | Run in order. Safe to run twice. |
| `seed.sql` | Optional. Adds `load_sample_data()` for Settings > "Load sample data". |
| `tests/run.sh` | Builds a throwaway local database, applies everything, runs the checks. |

## Apply the migrations

**Supabase CLI (preferred).** From the project root:

```bash
supabase link --project-ref <your-project-ref>
supabase db push            # applies supabase/migrations/*.sql in order
psql "$SUPABASE_DB_URL" -f supabase/seed.sql   # optional
```

**Dashboard.** SQL Editor > New query. Paste and run each file in `migrations/` in number order, one at a time, then `seed.sql` if you want sample data. Each file must finish without an error before you run the next.

After any later change that adds a function, run `0013_grants.sql` again. It removes the default "everyone may call this" grant and hands back only what each role needs.

## Run the tests

```bash
supabase/tests/run.sh
```

Needs PostgreSQL 16 binaries (`PG_BIN`, default `/usr/lib/postgresql/16/bin`). It creates a cluster under `/tmp/isowo-pgtest` on port 54329, runs, prints `PASS`/`FAIL` per check and a count, then stops and deletes the cluster. It never touches a Supabase project.

Not covered by the local tests, because they need real Supabase services: confirmation and reset emails, phone (SMS) sign-in, Supabase Auth's own rate limits, real file upload and signed URLs, and the API layer (PostgREST). Check those by hand on a staging project.

## Dashboard settings to switch on

Authentication > Sign In / Providers > Email:

- **Confirm email: ON.** Required. Staff join a business by signing up with the email they were invited on; the database only links them once that email is confirmed.
- **Secure email change: ON.**
- **Minimum password length: 8**, and set the character requirements to match the rules in `src/utils/password.ts`. Turn on **Prevent use of leaked passwords** if your plan has it.

Authentication > URL Configuration:

- **Site URL:** the production app address.
- **Redirect URLs:** add `<site>/auth/login` (where the confirmation email lands) and the page that sets a new password, plus the same on your local dev address. The app has `/auth/forgot-password` but no page yet for setting the new password after the emailed link: that page has to be built and its URL added here.

Authentication > Rate Limits: keep the defaults or lower them. Set sign-in/sign-up attempts per IP and emails per hour to figures you are comfortable with. Authentication > Attack Protection: turn on CAPTCHA for sign-up and sign-in before launch.

Authentication > Sign In / Providers > Phone: leave OFF until an SMS provider is chosen. Until then the "log in with phone" option in the app cannot work; hide it.

Authentication > Email: set up custom SMTP before launch. The built-in sender is limited to a few emails an hour.

Project Settings > API: exposed schemas stay at `public` (and `graphql_public`). Do **not** add `app`.

Storage: nothing to click. `0012_storage.sql` creates the three private buckets and their rules.

## Environment variables

| Variable | Where | Value |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | app (`.env`) | Project URL |
| `VITE_SUPABASE_ANON_KEY` | app (`.env`) | The anon (publishable) key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only (Edge Functions, billing webhook) | Never in the browser, never in `.env` files that Vite reads |
| `SUPABASE_DB_URL` | your terminal, CI | For `psql` and the CLI |

## Roles and what each can do

A person's access in a business comes from their staff record: role, home store, and status. Only `active` staff have any access. Permissions are the page ids the app already uses in Settings > Roles, plus two that guard actions: `payroll` and `void-sale`.

| Role | Default access |
| --- | --- |
| Owner | Everything, every store. Exactly one per business. Cannot be removed, deactivated or demoted. |
| Manager | Dashboard, customers, staff, partners, inventory, new sale, transactions, promotions, expenses, taxes, payroll, void/return. Not settings, roles or the Activity Log. Cannot edit their own staff record or payslip, appoint managers or hand out custom permissions. |
| Cashier | Dashboard, customers, new sale, transactions. Own payslips and attendance only. Cannot void or return. |
| Staff | Dashboard, new sale. Sees only the sales they billed. Own payslips and attendance only. |
| Custom role | Whatever the owner ticks. Only the owner creates or edits these. |

Store access: owners see every store. Everyone else sees their home store plus any store granted in `staff_store_access` (owner only), or all stores if `all_stores` is set.

The owner can change what manager, cashier and staff may open by editing `role_permissions`.

## Things the next engineer must know

1. **Every call names the business.** There is no server-side "current business" or "current store". Keep the selected business and store in the app and pass `business_id` / `store_id` to every query and function.
2. **Prices come from the database.** `complete_sale` takes product ids and quantities only. It ignores any price sent. The app's `CartLineInput.unitPrice` override is gone.
3. **Sales are read-only tables.** `sales`, `sale_items`, `sale_payments`, `sale_tax_lines`, `sale_returns`, `stock_movements`, `activity_log`, `subscriptions` and `register_shifts` cannot be written from the app. Use the functions.
4. **Errors.** Functions raise with a message that is safe to show, and the app's old error code in `details`: `forbidden`, `unauthenticated`, `not_found`, `invalid`, `conflict`, `insufficient_stock`. Map `error.details` to `ServiceError.code`. Foreign-key errors (`23503`) mean "still in use: archive instead".
5. **Stock never goes below zero.** The app clamped at zero; the database refuses instead (`insufficient_stock`). This applies to `adjust_stock` and transfers too.
6. **Void and return need `void-sale`.** The app let anyone do it. Cashiers now get "Ask a manager".
7. **Staff are invited, then accept.** `createStaff` inserts a row with status `invite_pending`. The person signs up with that email, confirms it, and the app calls `accept_staff_invite(business_id)`. Nobody can be set `active` before that. Sending the invite email is not built: use `supabase.auth.admin.inviteUserByEmail` from an Edge Function.
8. **Plan and trial are not editable from the app.** `updateBusiness({ plan })` no longer works. `subscriptions` is written only with the service role (your billing webhook). No payment provider is assumed; the provider columns are free text. Nothing blocks a business when its trial ends yet: that rule is not decided.
9. **Products with sales, customers with sales, categories with expenses, staff with payslips cannot be deleted.** Archive or deactivate.
10. **Files.** `logoUrl`, `imageUrl`, `receiptUrl` become storage paths (`logo_path`, `image_path`, `receipt_path`) of the form `<business_id>/<file>`. Show them with `createSignedUrl`.
11. **The sign-in throttle only guards the form.** A browser can call Supabase Auth directly and skip it. Supabase Auth rate limits and CAPTCHA are the real limit. To make it binding, move sign-in behind an Edge Function.
12. **Dates.** Day-based figures (attendance, lateness, "this month") use `businesses.timezone`, default `Africa/Lagos`.
13. **Register shifts and sale drafts** were kept in the browser. They now have tables, so they follow the user between devices.

## Service function → database

`rpc` means `supabase.rpc('name', {...})`. Everything else is a plain table query filtered by `business_id` (and `store_id` where shown). Column names are snake_case.

### auth.service

| Function | Backed by |
| --- | --- |
| `signUp` | `supabase.auth.signUp` (pass `full_name`, `phone`, `dial_code` in `options.data`), then rpc `create_business_for_new_user` once the user has a session |
| `login` | rpc `check_login_allowed` → `supabase.auth.signInWithPassword` → on failure rpc `record_failed_login`; on success rpc `clear_login_attempts` and rpc `record_activity` (`AUTH_ATTEMPT`) |
| `logout` | rpc `record_activity` (`LOGOUT`), then `supabase.auth.signOut` |
| `requestPasswordReset` | `supabase.auth.resetPasswordForEmail` |
| `changePassword` | `supabase.auth.updateUser({ password })` |
| `getSessionContext` | `profiles` (own row), `businesses`, `stores`, `staff_members` where `user_id` = me; `subscriptions` for plan and trial |
| `switchStore`, `switchBusiness` | App state only. The database checks access on every call. |
| (new) join a business | rpc `list_my_invites`, rpc `accept_staff_invite` |

### business.service

| Function | Backed by |
| --- | --- |
| `getBusiness`, `updateBusiness` | `businesses` (update needs `settings`; `plan` moved to `subscriptions`, read-only) |
| `listStores`, `getStore`, `createStore`, `updateStore` | `stores` (code and settings row are created by trigger) |
| `archiveStore`, `restoreStore` | `stores.archived` (the last open store cannot be archived) |

### staff.service

| Function | Backed by |
| --- | --- |
| `listStaff`, `getStaff` | `staff_members` |
| `getStaffSummary` | rpc `get_staff_summary` |
| `createStaff`, `updateStaff` | `staff_members` (`staff_code` assigned by trigger; rules in section "Roles") |
| `deactivateStaff`, `reactivateStaff` | `staff_members.account_status` |
| `deleteStaff` | delete from `staff_members` (refused for the owner and for staff with payslips) |

### customers.service

| Function | Backed by |
| --- | --- |
| `listCustomers`, `getCustomer` | view `customers_with_stats` |
| `getWalkInCustomer` | `customers` where `is_walk_in` |
| `getCustomersSummary` | rpc `get_customers_summary` |
| `createCustomer`, `updateCustomer` | `customers` (`code` assigned by trigger) |
| `archiveCustomer`, `restoreCustomer` | `customers.archived` |
| `deleteCustomer` | delete from `customers` (refused for Walk-in and for customers with sales) |

### partners.service, promotions.service

| Function | Backed by |
| --- | --- |
| `listPartners` … `deletePartner` | `partners` |
| `listPromotions` … `deletePromotion` | `promotions` (`liveOnly`: `active`, not `archived`, inside `starts_at`/`ends_at`) |

### products.service

| Function | Backed by |
| --- | --- |
| `listProducts`, `getProduct` | `products` with `product_variants(*)`, or view `products_with_stock` |
| `listCategories` | `product_categories` (kept in step with `products.category` by trigger) |
| `getInventorySummary` | rpc `get_inventory_summary` |
| `createProduct`, `updateProduct` | `products`, then insert/update/delete `product_variants` |
| `adjustStock` | rpc `adjust_stock` |
| `archiveProduct`, `restoreProduct` | `products.status` |
| `deleteProduct` | delete from `products` (refused once it appears on a sale) |
| (new) stock history | `stock_movements` |

### sales.service

| Function | Backed by |
| --- | --- |
| `listSales`, `getSale` | `sales` with `sale_items(*)`, `sale_payments(*)`, `sale_tax_lines(*)` |
| `getTransactionsSummary` | rpc `get_transactions_summary` |
| `previewSaleTotals` | rpc `preview_sale_totals` |
| `completeSale` | rpc `complete_sale` (send a fresh `p_client_ref` uuid per checkout so a retry cannot sell twice) |
| `recordPayment` | rpc `record_sale_payment` |
| `voidSale`, `returnSale` | rpc `void_sale`, rpc `return_sale` |
| Register shifts (component) | `register_shifts`; rpc `open_register_shift`, rpc `close_register_shift` |
| Drafts (component) | `sale_drafts` |

### expenses.service, taxes.service

| Function | Backed by |
| --- | --- |
| `listExpenses`, `getExpense`, `createExpense`, `updateExpense`, `deleteExpense` | `expenses` with `expense_categories(name)`; `date` is now `expense_date` |
| `getExpensesSummary` | rpc `get_expenses_summary` |
| `listExpenseCategories` … `deleteExpenseCategory` | `expense_categories` |
| `listTaxRates` … `deleteTaxRate`, `archiveTaxRate`, `restoreTaxRate` | `tax_rates` |
| `getTaxCollected` | rpc `get_tax_collected` |

### payroll.service, attendance.service

| Function | Backed by |
| --- | --- |
| `getMyPayrollSummary` | rpc `get_my_payroll_summary` |
| `listMyPayslips`, `listPayslips`, `getPayslip` | `payslips` (staff see their own; `payroll` permission sees all) |
| `createPayslip` | insert into `payslips` (`net_pay` is worked out by the database) or rpc `run_payroll` for everyone at once |
| `markPayslipPaid` | rpc `mark_payslip_paid` |
| `getMyAttendanceSummary` | rpc `get_my_attendance_summary` |
| `listMyAttendance`, `listAttendance` | `attendance_records` |
| `clockIn`, `clockOut` | rpc `clock_in`, rpc `clock_out` |

### settings.service

| Function | Backed by |
| --- | --- |
| `getSettings` | `business_settings`, `role_permissions`, `custom_roles`, `capital_assets` |
| `updateSettings` | `business_settings` (`staff_profile_fields`, `shop`); `role_permissions` and `custom_roles` for roles (owner only) |
| `getStoreSettings`, `updateStoreSettings` | `store_settings` (attendance and pay rules are plain columns; `credit_reminders` is JSON), `bank_accounts` |
| `addCapitalAsset`, `removeCapitalAsset` | `capital_assets` |

### dashboard.service, onboarding.service

| Function | Backed by |
| --- | --- |
| `getDashboardSummary` | rpc `get_dashboard_summary` (the app works out the date ranges and passes them) |
| `getPersonalSummary` | rpc `get_personal_summary` |
| `getChecklistProgress`, `getUnlockState` | rpc `get_onboarding_state` (returns the yes/no facts; titles and links stay in the app) |
| `showEveryTool` | update `businesses.show_all_tools` |

### activity.service, sampleData.service

| Function | Backed by |
| --- | --- |
| `appendActivity` | Not needed. Triggers and functions write the log. |
| `recordActivity` | rpc `record_activity` (exports, imports, log-in, log-out only) |
| `listActivity`, `getActivityEntry` | `activity_log` (needs `activity-log`; owner by default) |
| `getActivitySummary` | rpc `get_activity_summary` |
| `hasSampleData` | `business_settings.sample_data_loaded_at` |
| `loadSampleData` | rpc `load_sample_data` (from `seed.sql`; owner only, once) |

### tools.service

| Function | Backed by |
| --- | --- |
| `listToolRecords` | `tool_records` with `tool_record_lines(*)`, filter by `kind` |
| `createToolRecord`, `updateToolRecord` | insert/update `tool_records`, then its `tool_record_lines` (`number` and `total` are set by trigger). `partyId` becomes `partner_id`, `customer_id` or `dest_store_id` by kind. |
| `setToolRecordStatus` | update `tool_records.status` (not to `received` or `completed` for orders and transfers) |
| `deleteToolRecord` | delete from `tool_records` |
| `receivePurchaseOrder` | rpc `receive_purchase_order` |
| `completeStockTransfer` | rpc `complete_stock_transfer` |
| Profit & Loss, Leaderboard tools | rpc `get_profit_and_loss`, rpc `get_staff_leaderboard` |
