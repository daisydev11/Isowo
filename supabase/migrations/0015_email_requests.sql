-- 0015_email_requests.sql
-- The gate every product email passes through.
--
-- The send-email Edge Function calls prepare_email() as the signed-in person.
-- This function decides, from the database alone:
--   1. whether that person may cause this email,
--   2. who receives it (never an address supplied by the browser),
--   3. what it says (figures are read here, not sent by the browser),
--   4. whether it has been sent already.
-- It then writes a 'queued' row in email_log and returns everything the
-- function needs to render the email. finish_email() records the outcome and
-- can be called only with the service role.

create or replace function public.prepare_email(
  p_kind         text,
  p_business_id  uuid default null,
  p_reference_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_my_email text;
  v_my_name text;
  v_business public.businesses;
  v_owner public.staff_members;
  v_to text;
  v_to_name text;
  v_key text;
  v_data jsonb := '{}'::jsonb;
  v_staff public.staff_members;
  v_slip public.payslips;
  v_sale public.sales;
  v_sub public.subscriptions;
  v_customer public.customers;
  v_store public.stores;
  v_settings public.store_settings;
  v_items jsonb;
  v_log_id uuid;
  -- TODO(owner): confirm how many days before the trial ends the reminder goes out.
  c_trial_notice_days constant int := 3;
  c_max_receipt_emails constant int := 3;
begin
  if p_kind is null or p_kind not in ('welcome', 'staff_invite', 'password_changed', 'payslip_ready',
                                      'low_stock_digest', 'trial_ending', 'receipt') then
    perform app.fail('invalid', 'Unknown kind of email.');
  end if;

  select lower(u.email) into v_my_email from auth.users u where u.id = v_uid;
  select nullif(p.full_name, '') into v_my_name from public.profiles p where p.id = v_uid;

  if p_kind = 'password_changed' then
    -- About the caller's own account: no business involved.
    if v_my_email is null then
      return jsonb_build_object('send', false, 'reason', 'no_recipient');
    end if;
    v_to := v_my_email;
    v_to_name := v_my_name;
    -- At most one notice in any ten minutes.
    v_key := 'password_changed:' || v_uid::text || ':' || (floor(extract(epoch from now()) / 600))::bigint::text;
    v_data := jsonb_build_object('full_name', coalesce(v_my_name, ''), 'changed_at', now());
  else
    if p_business_id is null or not app.is_member(p_business_id) then
      perform app.fail('forbidden', 'You do not have permission to do that.');
    end if;
    select * into v_business from public.businesses b where b.id = p_business_id;
    select * into v_owner from public.staff_members s where s.business_id = p_business_id and s.role = 'owner';
  end if;

  if p_kind = 'welcome' then
    if not app.is_owner(p_business_id) then
      perform app.fail('forbidden', 'You do not have permission to do that.');
    end if;
    select * into v_sub from public.subscriptions s where s.business_id = p_business_id;
    v_to := v_my_email;
    v_to_name := coalesce(v_my_name, v_owner.full_name);
    v_key := 'welcome:' || p_business_id::text;
    v_data := jsonb_build_object('full_name', coalesce(v_my_name, v_owner.full_name), 'business_name', v_business.name,
                                 'trial_ends_at', v_sub.trial_ends_at);

  elsif p_kind = 'staff_invite' then
    if not app.can(p_business_id, 'staff') then
      perform app.fail('forbidden', 'You do not have permission to do that.');
    end if;
    select * into v_staff from public.staff_members s where s.id = p_reference_id and s.business_id = p_business_id;
    if not found then
      perform app.fail('not_found', 'Staff member not found.');
    end if;
    if v_staff.user_id is not null or v_staff.account_status not in ('invite_pending', 'contract_pending') then
      return jsonb_build_object('send', false, 'reason', 'already_joined');
    end if;
    v_to := v_staff.email;
    v_to_name := v_staff.full_name;
    -- One invitation a day per person, so "send again" works tomorrow but cannot be used to pester.
    v_key := 'staff_invite:' || v_staff.id::text || ':' || app.business_today(p_business_id)::text;
    v_data := jsonb_build_object('staff_name', v_staff.full_name, 'business_name', v_business.name, 'role', v_staff.role,
                                 'invited_by', (app.my_staff(p_business_id)).full_name, 'email', v_staff.email);

  elsif p_kind = 'payslip_ready' then
    if not app.can(p_business_id, 'payroll') then
      perform app.fail('forbidden', 'You do not have permission to do that.');
    end if;
    select * into v_slip from public.payslips p where p.id = p_reference_id and p.business_id = p_business_id;
    if not found then
      perform app.fail('not_found', 'Payslip not found.');
    end if;
    select * into v_staff from public.staff_members s where s.id = v_slip.staff_id;
    if v_staff.email like '%@no-email.invalid' then
      return jsonb_build_object('send', false, 'reason', 'no_recipient');
    end if;
    v_to := v_staff.email;
    v_to_name := v_staff.full_name;
    v_key := 'payslip_ready:' || v_slip.id::text;
    v_data := jsonb_build_object('staff_name', v_staff.full_name, 'business_name', v_business.name,
      'period_start', v_slip.period_start, 'period_end', v_slip.period_end, 'base_salary', v_slip.base_salary,
      'commission', v_slip.commission, 'transport_allowance', v_slip.transport_allowance,
      'deductions', v_slip.deductions, 'net_pay', v_slip.net_pay, 'status', v_slip.status);

  elsif p_kind = 'low_stock_digest' then
    -- p_reference_id is the store.
    if p_reference_id is null or not app.has_store(p_business_id, p_reference_id) then
      perform app.fail('forbidden', 'You do not have permission to do that.');
    end if;
    select * into v_store from public.stores s where s.id = p_reference_id and s.business_id = p_business_id;
    select * into v_settings from public.store_settings s where s.store_id = p_reference_id;
    if not coalesce(v_settings.low_stock_alerts, true) then
      return jsonb_build_object('send', false, 'reason', 'alerts_off');
    end if;
    -- The owner's own choice in Settings > Business profile > Notifications.
    if exists (select 1 from public.notification_preferences n
               where n.user_id = v_owner.user_id and n.business_id = p_business_id and not n.low_stock) then
      return jsonb_build_object('send', false, 'reason', 'preference_off');
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'left', x.stock_on_hand,
                                                 'reorder_level', x.reorder_level, 'level', x.stock_level)
                              order by x.stock_on_hand, x.name), '[]'::jsonb)
      into v_items
    from (select p.name, p.stock_on_hand, p.reorder_level, p.stock_level
          from public.products_with_stock p
          where p.business_id = p_business_id and p.store_id = p_reference_id
            and p.status = 'active' and p.type = 'product' and p.stock_level <> 'ok'
          order by p.stock_on_hand, p.name limit 50) x;
    if jsonb_array_length(v_items) = 0 then
      return jsonb_build_object('send', false, 'reason', 'nothing_low');
    end if;
    v_to := v_owner.email;
    v_to_name := v_owner.full_name;
    -- One digest per store per day.
    v_key := 'low_stock_digest:' || p_reference_id::text || ':' || app.business_today(p_business_id)::text;
    v_data := jsonb_build_object('full_name', v_owner.full_name, 'business_name', v_business.name,
                                 'store_name', v_store.name, 'items', v_items);

  elsif p_kind = 'trial_ending' then
    select * into v_sub from public.subscriptions s where s.business_id = p_business_id;
    if not found or v_sub.status <> 'trialing' or v_sub.trial_ends_at <= now()
       or v_sub.trial_ends_at > now() + make_interval(days => c_trial_notice_days) then
      return jsonb_build_object('send', false, 'reason', 'not_due');
    end if;
    v_to := v_owner.email;
    v_to_name := v_owner.full_name;
    v_key := 'trial_ending:' || p_business_id::text || ':' || v_sub.trial_ends_at::date::text;
    v_data := jsonb_build_object('full_name', v_owner.full_name, 'business_name', v_business.name, 'plan', v_sub.plan,
      'trial_ends_at', v_sub.trial_ends_at, 'grace_ends_at', v_sub.grace_ends_at,
      'days_left', greatest(1, ceil(extract(epoch from (v_sub.trial_ends_at - now())) / 86400)::int));

  elsif p_kind = 'receipt' then
    -- The same rule as reading the sale: its store, and either the Transactions page or your own sale.
    select * into v_sale from public.sales s where s.id = p_reference_id and s.business_id = p_business_id;
    if not found or not app.has_store(p_business_id, v_sale.store_id)
       or not (app.can(p_business_id, 'transactions') or v_sale.billed_by_id = v_uid) then
      perform app.fail('not_found', 'Sale not found.');
    end if;
    select * into v_customer from public.customers c where c.id = v_sale.customer_id;
    if v_customer.is_walk_in or nullif(btrim(coalesce(v_customer.email, '')), '') is null then
      perform app.fail('invalid', 'This customer has no email address on file. Add one in Customers first.');
    end if;
    if lower(btrim(v_customer.email)) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
      perform app.fail('invalid', 'The email address saved for this customer does not look right.');
    end if;
    if (select count(*) from public.email_log l
        where l.kind = 'receipt' and l.reference_id = v_sale.id and l.status <> 'failed') >= c_max_receipt_emails then
      perform app.fail('conflict', 'This receipt has already been emailed three times.');
    end if;
    select * into v_store from public.stores s where s.id = v_sale.store_id;
    select * into v_settings from public.store_settings s where s.store_id = v_sale.store_id;
    v_to := lower(btrim(v_customer.email));
    v_to_name := v_customer.name;
    v_key := 'receipt:' || v_sale.id::text || ':' || gen_random_uuid()::text;
    v_data := jsonb_build_object('business_name', v_business.name, 'business_phone', v_business.phone,
      'business_address', coalesce(v_store.address, v_business.address), 'store_name', v_store.name,
      'receipt_header', v_settings.receipt_header, 'receipt_footer', v_settings.receipt_footer,
      'show_tax', coalesce(v_settings.show_tax_on_receipt, true), 'sale', app.sale_json(v_sale.id));
  end if;

  if v_to is null or v_to like '%@no-email.invalid' then
    return jsonb_build_object('send', false, 'reason', 'no_recipient');
  end if;

  begin
    insert into public.email_log (business_id, requested_by, kind, recipient, reference_id, dedupe_key)
    values (p_business_id, v_uid, p_kind, v_to, p_reference_id, v_key)
    returning id into v_log_id;
  exception when unique_violation then
    return jsonb_build_object('send', false, 'reason', 'already_sent');
  end;

  return jsonb_build_object('send', true, 'log_id', v_log_id, 'kind', p_kind, 'to', v_to,
                            'to_name', coalesce(v_to_name, ''), 'data', v_data);
end;
$$;

-- Records how a queued email ended. Service role only: the Edge Function
-- calls it after the provider answers.
create or replace function public.finish_email(
  p_log_id              uuid,
  p_status              text,
  p_provider            text default null,
  p_provider_message_id text default null,
  p_error               text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if p_status not in ('sent', 'failed') then
    perform app.fail('invalid', 'Unknown status.');
  end if;
  update public.email_log l
     set status = p_status,
         provider = left(p_provider, 40),
         provider_message_id = left(p_provider_message_id, 200),
         error = left(p_error, 500),
         sent_at = case when p_status = 'sent' then now() end
   where l.id = p_log_id and l.status = 'queued';
end;
$$;
