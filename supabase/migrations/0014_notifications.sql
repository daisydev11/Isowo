-- 0014_notifications.sql
-- Two tables behind the emails the product sends itself.
--   notification_preferences  each person's own choices, per business
--   email_log                 one row per email asked for: who, what, and how it ended
-- Sign-up, password-reset and invite-link emails are sent by Supabase Auth
-- and are not recorded here.

create table if not exists public.notification_preferences (
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  business_id    uuid not null references public.businesses (id) on delete cascade,
  low_stock      boolean not null default true,
  daily_summary  boolean not null default true,
  credit_due     boolean not null default true,
  staff_activity boolean not null default false,
  product_news   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, business_id)
);

create table if not exists public.email_log (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid references public.businesses (id) on delete cascade,
  requested_by        uuid references auth.users (id) on delete set null,
  kind                text not null check (kind in
                        ('welcome', 'staff_invite', 'password_changed', 'payslip_ready',
                         'low_stock_digest', 'trial_ending', 'receipt')),
  recipient           text not null check (length(recipient) between 3 and 254),
  reference_id        uuid,
  -- Two requests with the same key are the same email; the second is refused.
  dedupe_key          text not null,
  status              text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  provider            text,
  provider_message_id text,
  error               text,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz
);
-- A failed send may be tried again; a queued or sent one may not.
create unique index if not exists email_log_dedupe_uq on public.email_log (dedupe_key) where status <> 'failed';
create index if not exists email_log_business_idx on public.email_log (business_id, created_at desc);
create index if not exists email_log_reference_idx on public.email_log (reference_id) where reference_id is not null;

drop trigger if exists trg_touch_updated_at on public.notification_preferences;
create trigger trg_touch_updated_at before update on public.notification_preferences
  for each row execute function app.touch_updated_at();

alter table public.notification_preferences enable row level security;
alter table public.email_log enable row level security;
revoke all on table public.notification_preferences, public.email_log from public, anon, authenticated;
grant all on table public.notification_preferences, public.email_log to service_role;
grant select, insert, update on table public.notification_preferences to authenticated;
grant select on table public.email_log to authenticated;

-- Preferences: your own rows, in businesses you belong to. Nobody else's.
drop policy if exists notification_preferences_select_own on public.notification_preferences;
create policy notification_preferences_select_own on public.notification_preferences for select to authenticated
  using (user_id = auth.uid() and app.is_member(business_id));
drop policy if exists notification_preferences_insert_own on public.notification_preferences;
create policy notification_preferences_insert_own on public.notification_preferences for insert to authenticated
  with check (user_id = auth.uid() and app.is_member(business_id));
drop policy if exists notification_preferences_update_own on public.notification_preferences;
create policy notification_preferences_update_own on public.notification_preferences for update to authenticated
  using (user_id = auth.uid() and app.is_member(business_id))
  with check (user_id = auth.uid() and app.is_member(business_id));

-- The log is read-only for clients, and only for people who can open Settings
-- (the owner by default). Rows are written by prepare_email() and finish_email().
drop policy if exists email_log_select_settings on public.email_log;
create policy email_log_select_settings on public.email_log for select to authenticated
  using (business_id is not null and app.can(business_id, 'settings'));
