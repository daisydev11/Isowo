-- 0006_onboarding.sql
-- Sign-up, staff invites, the "Get started" checklist and the "Unlock more" panel.

-- Default page lists for the built-in roles. These mirror the app's defaults,
-- plus two action permissions for managers: payroll and void-sale.
create or replace function app.default_role_allowed(p_role text)
returns text[]
language sql
immutable
set search_path = pg_catalog
as $$
  select case p_role
    when 'owner' then array['*']
    when 'manager' then array['dashboard', 'customers', 'staff', 'partners', 'inventory', 'new-sale', 'transactions',
                              'promotions', 'expenses', 'taxes', 'my-payroll', 'my-attendance', 'payroll', 'void-sale']
    when 'cashier' then array['dashboard', 'customers', 'new-sale', 'transactions', 'my-payroll', 'my-attendance']
    else array['dashboard', 'new-sale', 'my-payroll', 'my-attendance']
  end;
$$;

-- Called once, straight after supabase.auth.signUp() succeeds and the user
-- has a session. Builds the business, its first store, the owner's staff
-- record, the Walk-in Customer, default settings and the trial.
create or replace function public.create_business_for_new_user(
  p_business_name text,
  p_full_name     text default null,
  p_setup         text default 'solo',
  p_phone         text default null,
  p_dial_code     text default null,
  p_address       text default null,
  p_referral_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_email text;
  v_name text;
  v_business_id uuid;
  v_store_id uuid;
  v_staff_id uuid;
  v_code text := nullif(upper(btrim(coalesce(p_referral_code, ''))), '');
  v_referrer uuid;
  v_own_code text;
  -- TODO(owner): confirm trial length and grace period. Placeholder: 14 days plus 7.
  c_trial_days constant int := 14;
  c_grace_days constant int := 7;
  c_max_owned constant int := 5;
begin
  if nullif(btrim(coalesce(p_business_name, '')), '') is null then
    perform app.fail('invalid', 'Enter your business name.');
  end if;
  if coalesce(p_setup, 'solo') not in ('solo', 'staff', 'multi') then
    perform app.fail('invalid', 'Choose how your business is set up.');
  end if;
  -- Serialise per user so two fast calls cannot both pass the limit below.
  perform pg_advisory_xact_lock(hashtextextended('create_business:' || v_uid::text, 0));
  if (select count(*) from public.businesses b where b.owner_id = v_uid) >= c_max_owned then
    perform app.fail('conflict', 'You have reached the number of businesses one account can own.');
  end if;

  select coalesce(u.email, '') into v_email from auth.users u where u.id = v_uid;
  if not found then
    perform app.fail('unauthenticated', 'You are signed out. Log in to continue.');
  end if;
  v_email := lower(v_email);

  insert into public.profiles (id, full_name, email, dial_code, phone)
  values (v_uid, left(btrim(coalesce(p_full_name, '')), 120), v_email, left(p_dial_code, 8), left(p_phone, 20))
  on conflict (id) do update
    set full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end,
        dial_code = coalesce(excluded.dial_code, public.profiles.dial_code),
        phone     = coalesce(excluded.phone, public.profiles.phone);
  select nullif(p.full_name, '') into v_name from public.profiles p where p.id = v_uid;
  v_name := coalesce(v_name, split_part(v_email, '@', 1), 'Owner');

  if v_code is not null then
    select r.business_id into v_referrer from public.referral_codes r where r.code = v_code;
  end if;

  perform set_config('app.skip_activity', 'on', true);

  insert into public.businesses (name, owner_id, email, phone, address, setup, referred_by_code)
  values (btrim(p_business_name), v_uid, v_email, p_phone, nullif(btrim(coalesce(p_address, '')), ''),
          coalesce(p_setup, 'solo'), case when v_referrer is not null then v_code end)
  returning id into v_business_id;

  insert into public.stores (business_id, name, code, address)
  values (v_business_id, btrim(p_business_name), 'MAIN', nullif(btrim(coalesce(p_address, '')), ''))
  returning id into v_store_id;                      -- store_settings row comes from the store trigger

  insert into public.staff_members (business_id, store_id, user_id, full_name, email, phone, role, account_status, all_stores)
  values (v_business_id, v_store_id, v_uid, v_name,
          case when v_email = '' then v_uid::text || '@no-email.invalid' else v_email end,
          p_phone, 'owner', 'active', true)
  returning id into v_staff_id;

  insert into public.customers (business_id, code, name, tag, is_walk_in)
  values (v_business_id, 'WALK-IN', 'Walk-in Customer', 'Walk-in', true);

  insert into public.expense_categories (business_id, name, built_in)
  select v_business_id, n, true
  from unnest(array['Rent', 'Salaries', 'Fuel and power', 'Supplies', 'Transport', 'Repairs', 'Other']) n;

  insert into public.role_permissions (business_id, role, allowed)
  select v_business_id, r, app.default_role_allowed(r)
  from unnest(array['owner', 'manager', 'cashier', 'staff']) r;

  insert into public.business_settings (business_id, staff_profile_fields)
  values (v_business_id, '[
    {"key": "phone", "label": "Phone number", "required": true, "enabled": true},
    {"key": "address", "label": "Home address", "required": false, "enabled": true},
    {"key": "nextOfKin", "label": "Next of kin", "required": false, "enabled": true},
    {"key": "bank", "label": "Bank details for salary", "required": false, "enabled": true},
    {"key": "idDocument", "label": "Government ID", "required": false, "enabled": false}]'::jsonb);

  insert into public.subscriptions (business_id, plan, status, trial_started_at, trial_ends_at, grace_ends_at)
  values (v_business_id, 'solo', 'trialing', now(), now() + make_interval(days => c_trial_days),
          now() + make_interval(days => c_trial_days + c_grace_days));

  -- The business's own code to share, and the redemption of the code it used.
  loop
    v_own_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.referral_codes (code, business_id) values (v_own_code, v_business_id);
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;
  if v_referrer is not null then
    insert into public.referrals (referrer_business_id, referred_business_id, code)
    values (v_referrer, v_business_id, v_code);
  end if;

  perform set_config('app.skip_activity', 'off', true);
  perform app.log_activity(v_business_id, 'CREATE', 'Business', v_business_id, 'Created ' || btrim(p_business_name));
  perform app.log_activity(v_business_id, 'AUTH_ATTEMPT', 'Session', null, 'Signed up and logged in');

  return jsonb_build_object('business_id', v_business_id, 'store_id', v_store_id, 'staff_id', v_staff_id,
                            'referral_applied', v_referrer is not null);
end;
$$;

-- Invites waiting for the signed-in person (matched on their confirmed email).
create or replace function public.list_my_invites()
returns table (business_id uuid, business_name text, staff_id uuid, role text, account_status text)
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select s.business_id, b.name, s.id, s.role, s.account_status
  from auth.users u
  join public.staff_members s on s.email = lower(u.email)
  join public.businesses b on b.id = s.business_id
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and s.user_id is null
    and s.account_status in ('invite_pending', 'contract_pending');
$$;

-- Links the signed-in person to the staff record a business created for
-- their email. Requires a confirmed email, so nobody can claim an invite
-- by signing up with an address they do not control.
create or replace function public.accept_staff_invite(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_email text;
  v_confirmed timestamptz;
  v_staff public.staff_members;
begin
  select lower(u.email), u.email_confirmed_at into v_email, v_confirmed from auth.users u where u.id = v_uid;
  if v_email is null or v_confirmed is null then
    perform app.fail('forbidden', 'Confirm your email address before joining a business.');
  end if;
  select * into v_staff from public.staff_members s
  where s.business_id = p_business_id and s.email = v_email and s.user_id is null
    and s.account_status in ('invite_pending', 'contract_pending')
  for update;
  if not found then
    perform app.fail('not_found', 'There is no invite waiting for you from that business.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  update public.staff_members s
     set user_id = v_uid,
         account_status = case when s.account_status = 'invite_pending' then 'active' else s.account_status end
   where s.id = v_staff.id
  returning * into v_staff;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(p_business_id, 'UPDATE', 'Staff', v_staff.id, v_staff.full_name || ' accepted their invite');
  return jsonb_build_object('business_id', p_business_id, 'staff_id', v_staff.id,
                            'role', v_staff.role, 'account_status', v_staff.account_status);
end;
$$;

-- For events only the browser knows about: exports, imports, log-ins and
-- log-outs. Everything else is logged by the database itself. Entries written
-- this way are marked so they can be told apart from server-written ones.
create or replace function public.record_activity(
  p_business_id   uuid,
  p_action        text,
  p_resource_type text,
  p_resource_id   uuid default null,
  p_summary       text default null,
  p_details       jsonb default null,
  p_status        text default 'success')
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  perform app.require_user();
  if not app.is_member(p_business_id) then
    perform app.fail('forbidden', 'You do not have permission to do that.');
  end if;
  if p_action not in ('AUTH_ATTEMPT', 'LOGOUT', 'EXPORT', 'IMPORT') then
    perform app.fail('invalid', 'That kind of entry is written by the server.');
  end if;
  if coalesce(p_status, 'success') not in ('success', 'failed') then
    perform app.fail('invalid', 'Unknown status.');
  end if;
  if p_details is not null and (jsonb_typeof(p_details) <> 'object' or length(p_details::text) > 2000) then
    perform app.fail('invalid', 'Details are too large.');
  end if;
  perform app.log_activity(p_business_id, p_action, left(coalesce(p_resource_type, 'Session'), 40), p_resource_id,
                           left(p_summary, 300),
                           coalesce(p_details, '{}'::jsonb) || jsonb_build_object('source', 'client'), p_status);
end;
$$;

-- Facts behind the "Get started" checklist and the "Unlock more" panel.
-- Returns yes/no answers only, so every member can see their progress even
-- when their role cannot open the underlying pages.
create or replace function public.get_onboarding_state(p_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_has_sale boolean;
  v_has_customer boolean;
  v_has_staff boolean;
  v_has_partner boolean;
  v_has_second_store boolean;
  v_show_all boolean;
begin
  perform app.require_user();
  if not app.is_member(p_business_id) then
    perform app.fail('forbidden', 'You do not have permission to do that.');
  end if;
  v_has_sale := exists (select 1 from public.sales s where s.business_id = p_business_id);
  v_has_customer := exists (select 1 from public.customers c where c.business_id = p_business_id and not c.is_walk_in);
  v_has_staff := (select count(*) from public.staff_members s where s.business_id = p_business_id) > 1;
  v_has_partner := exists (select 1 from public.partners p where p.business_id = p_business_id);
  v_has_second_store := (select count(*) from public.stores s where s.business_id = p_business_id and not s.archived) > 1;
  select b.show_all_tools into v_show_all from public.businesses b where b.id = p_business_id;

  return jsonb_build_object(
    'show_all', v_show_all,
    'checklist', jsonb_build_object('account', true, 'first-sale', v_has_sale,
                                    'customer', v_has_customer, 'staff', v_has_staff),
    'unlocked', jsonb_build_object('suppliers', v_has_partner or v_show_all,
                                   'customers', v_has_customer or v_show_all,
                                   'sales', v_has_sale or v_show_all,
                                   'staff', v_has_staff or v_show_all,
                                   'stores', v_has_second_store or v_show_all));
end;
$$;
