-- Notification preferences, the email log and the prepare_email() gate (migrations 0014-0016).

-- Preferences: your own rows only.
do $$
begin
  perform t.login('ua');
  insert into public.notification_preferences (business_id, low_stock) values (t.id('A'), true);
  perform t.eq('preferences: a person can save their own choices', (select count(*) from public.notification_preferences), 1::bigint);
  perform t.eq('preferences: user_id defaults to the caller', (select user_id from public.notification_preferences), t.id('ua'));
  perform t.eq('preferences: defaults match the app', (select array[daily_summary, credit_due, staff_activity, product_news] from public.notification_preferences), array[true, true, false, false]);
  perform t.throws('preferences: cannot write a row for someone else',
    format('insert into public.notification_preferences (user_id, business_id) values (%L, %L)', t.id('um'), t.id('A')), '42501');
  perform t.throws('preferences: cannot write a row for a business you are not in',
    format('insert into public.notification_preferences (business_id) values (%L)', t.id('B')), '42501');

  perform t.login('um');
  perform t.eq('preferences: the manager does not see the owner''s choices', (select count(*) from public.notification_preferences), 0::bigint);
  perform t.eq('preferences: the manager cannot change the owner''s choices',
    t.touched('update public.notification_preferences set low_stock = false'), 0::bigint);
  insert into public.notification_preferences (business_id, product_news) values (t.id('A'), true);
  perform t.eq('preferences: the manager sees their own row', (select count(*) from public.notification_preferences), 1::bigint);

  perform t.login('ub');
  perform t.eq('preferences: another business sees none of them', (select count(*) from public.notification_preferences), 0::bigint);
  perform t.login('ux');
  perform t.throws('preferences: a stranger cannot save choices for Alpha',
    format('insert into public.notification_preferences (business_id) values (%L)', t.id('A')), '42501');
  perform t.anon();
  perform t.throws('preferences: anon cannot read', 'select count(*) from public.notification_preferences', '42501');
  perform t.throws('email log: anon cannot read', 'select count(*) from public.email_log', '42501');
  perform t.throws('prepare_email: anon cannot call it', 'select public.prepare_email(''password_changed'')', '42501');
end $$;

-- Welcome and password-changed: about the caller's own account.
do $$
declare j jsonb;
begin
  perform t.login('ua');
  j := public.prepare_email('welcome', t.id('A'));
  perform t.ok('welcome: goes to the owner', (j ->> 'send')::boolean and j ->> 'to' = 'ada@alpha.test', j::text);
  perform t.eq('welcome: carries the business name', j #>> '{data,business_name}', 'Alpha Stores');
  perform t.ok('welcome: carries the trial end date', (j #>> '{data,trial_ends_at}') is not null);
  j := public.prepare_email('welcome', t.id('A'));
  perform t.ok('welcome: is sent once only', not (j ->> 'send')::boolean and j ->> 'reason' = 'already_sent', j::text);
  perform t.throws('welcome: not for a business you do not own',
    format('select public.prepare_email(''welcome'', %L)', t.id('B')), 'forbidden');

  perform t.login('um');
  perform t.throws('welcome: a manager cannot trigger it', format('select public.prepare_email(''welcome'', %L)', t.id('A')), 'forbidden');
  j := public.prepare_email('password_changed');
  perform t.ok('password changed: goes to the caller, no business needed', (j ->> 'send')::boolean and j ->> 'to' = 'musa@alpha.test', j::text);
  j := public.prepare_email('password_changed');
  perform t.ok('password changed: at most one notice in ten minutes', not (j ->> 'send')::boolean, j::text);
  perform t.throws('unknown kinds are refused', 'select public.prepare_email(''newsletter'')', 'invalid');

  perform t.login('ux');
  perform t.throws('a stranger cannot ask for any business email',
    format('select public.prepare_email(''trial_ending'', %L)', t.id('A')), 'forbidden');
  j := public.prepare_email('password_changed');
  perform t.ok('password changed: works for a person with no business', (j ->> 'send')::boolean and j ->> 'to' = 'xavier@none.test');
end $$;

-- Staff invitation: only people who manage staff, only to the invited address, once a day.
do $$
declare j jsonb; v_invite uuid;
begin
  perform t.root();
  select id into v_invite from public.staff_members where email = 'late@alpha.test';
  perform t.keep('A.invite_staff', v_invite);

  perform t.login('uc');
  perform t.throws('staff invite: a cashier cannot send one',
    format('select public.prepare_email(''staff_invite'', %L, %L)', t.id('A'), v_invite), 'forbidden');

  perform t.login('ua');
  j := public.prepare_email('staff_invite', t.id('A'), v_invite);
  perform t.ok('staff invite: goes to the address on the staff record', (j ->> 'send')::boolean and j ->> 'to' = 'late@alpha.test', j::text);
  perform t.eq('staff invite: names the business', j #>> '{data,business_name}', 'Alpha Stores');
  perform t.eq('staff invite: names the role', j #>> '{data,role}', 'cashier');
  perform t.eq('staff invite: names who invited them', j #>> '{data,invited_by}', 'Ada Owner');
  j := public.prepare_email('staff_invite', t.id('A'), v_invite);
  perform t.ok('staff invite: one a day per person', not (j ->> 'send')::boolean and j ->> 'reason' = 'already_sent', j::text);
  j := public.prepare_email('staff_invite', t.id('A'), t.id('A.cashier_staff'));
  perform t.ok('staff invite: not sent to someone who has already joined', j ->> 'reason' = 'already_joined', j::text);
  perform t.throws('staff invite: not for a staff record of another business',
    format('select public.prepare_email(''staff_invite'', %L, %L)', t.id('A'), t.id('B.owner_staff')), 'not_found');

  perform t.login('ub');
  perform t.throws('staff invite: another business cannot invite Alpha''s staff',
    format('select public.prepare_email(''staff_invite'', %L, %L)', t.id('A'), v_invite), 'forbidden');
  perform t.throws('staff invite: nor by naming its own business with Alpha''s staff id',
    format('select public.prepare_email(''staff_invite'', %L, %L)', t.id('B'), v_invite), 'not_found');
end $$;

-- Payslip ready: needs the payroll permission; goes to the staff member.
do $$
declare j jsonb; v_slip uuid;
begin
  perform t.login('ua');
  insert into public.payslips (business_id, staff_id, period_start, period_end, base_salary, commission, deductions)
  values (t.id('A'), t.id('A.cashier_staff'), '2019-03-01', '2019-03-31', 95000, 5000, 1000) returning id into v_slip;

  perform t.login('uc');
  perform t.throws('payslip email: a cashier cannot send one, even for their own payslip',
    format('select public.prepare_email(''payslip_ready'', %L, %L)', t.id('A'), v_slip), 'forbidden');

  perform t.login('ua');
  j := public.prepare_email('payslip_ready', t.id('A'), v_slip);
  perform t.ok('payslip email: goes to the staff member', (j ->> 'send')::boolean and j ->> 'to' = 'chi@alpha.test', j::text);
  perform t.eq('payslip email: net pay is read from the database', (j #>> '{data,net_pay}')::numeric, 99000::numeric);
  j := public.prepare_email('payslip_ready', t.id('A'), v_slip);
  perform t.ok('payslip email: once per payslip', not (j ->> 'send')::boolean, j::text);

  perform t.login('ub');
  perform t.throws('payslip email: another business cannot reach Alpha''s payslip',
    format('select public.prepare_email(''payslip_ready'', %L, %L)', t.id('B'), v_slip), 'not_found');
end $$;

-- Low-stock digest: store setting, the owner's preference, and one a day.
do $$
declare j jsonb;
begin
  perform t.login('ua');
  update public.products set quantity = 1, reorder_level = 3 where id = t.id('A.soap');
  j := public.prepare_email('low_stock_digest', t.id('A'), t.id('A.store'));
  perform t.ok('low stock: goes to the owner', (j ->> 'send')::boolean and j ->> 'to' = 'ada@alpha.test', j::text);
  perform t.ok('low stock: lists the low item with what is left',
    exists (select 1 from jsonb_array_elements(j #> '{data,items}') i where i ->> 'name' = 'Bulk Soap' and (i ->> 'left')::int = 1), j::text);
  perform t.ok('low stock: lists nothing that is fine',
    not exists (select 1 from jsonb_array_elements(j #> '{data,items}') i where i ->> 'level' = 'ok'));
  j := public.prepare_email('low_stock_digest', t.id('A'), t.id('A.store'));
  perform t.ok('low stock: one digest per store per day', j ->> 'reason' = 'already_sent', j::text);

  perform t.root();
  delete from public.email_log where kind = 'low_stock_digest';
  perform t.login('ua');
  update public.notification_preferences set low_stock = false where business_id = t.id('A');
  j := public.prepare_email('low_stock_digest', t.id('A'), t.id('A.store'));
  perform t.ok('low stock: respects the owner''s notification preference', j ->> 'reason' = 'preference_off', j::text);
  update public.notification_preferences set low_stock = true where business_id = t.id('A');
  update public.store_settings set low_stock_alerts = false where store_id = t.id('A.store');
  j := public.prepare_email('low_stock_digest', t.id('A'), t.id('A.store'));
  perform t.ok('low stock: respects the store''s alert setting', j ->> 'reason' = 'alerts_off', j::text);
  update public.store_settings set low_stock_alerts = true where store_id = t.id('A.store');

  perform t.login('uc');
  perform t.throws('low stock: not for a store the caller does not work in',
    format('select public.prepare_email(''low_stock_digest'', %L, %L)', t.id('A'), t.id('A.store2')), 'forbidden');
  j := public.prepare_email('low_stock_digest', t.id('A'), t.id('A.store'));
  perform t.ok('low stock: a cashier''s sale can trigger it, and it still goes to the owner', j ->> 'to' = 'ada@alpha.test', j::text);
  perform t.throws('low stock: not with another business''s store',
    format('select public.prepare_email(''low_stock_digest'', %L, %L)', t.id('A'), t.id('B.store')), 'forbidden');
end $$;

-- Trial ending: only inside the notice window, once.
do $$
declare j jsonb;
begin
  perform t.login('ua');
  j := public.prepare_email('trial_ending', t.id('A'));
  perform t.ok('trial ending: not sent with two weeks still to go', j ->> 'reason' = 'not_due', j::text);
  perform t.root();
  update public.subscriptions set trial_ends_at = now() + interval '2 days' where business_id = t.id('A');
  perform t.login('us');
  j := public.prepare_email('trial_ending', t.id('A'));
  perform t.ok('trial ending: sent inside the window, to the owner whoever is signed in', (j ->> 'send')::boolean and j ->> 'to' = 'ada@alpha.test', j::text);
  perform t.eq('trial ending: counts the days left', (j #>> '{data,days_left}')::int, 2);
  j := public.prepare_email('trial_ending', t.id('A'));
  perform t.ok('trial ending: once only', j ->> 'reason' = 'already_sent', j::text);
  perform t.root();
  update public.subscriptions set trial_ends_at = now() - interval '1 day' where business_id = t.id('A');
  delete from public.email_log where kind = 'trial_ending';
  perform t.login('ua');
  j := public.prepare_email('trial_ending', t.id('A'));
  perform t.ok('trial ending: not sent after the trial has ended', j ->> 'reason' = 'not_due', j::text);
  perform t.root();
  update public.subscriptions set trial_ends_at = now() + interval '14 days' where business_id = t.id('A');
end $$;

-- Customer receipt: only for that business's sale, only to the address on file, at most three times.
do $$
declare j jsonb; r jsonb; v_sale uuid; v_walkin_sale uuid; v_cashier_sale uuid;
begin
  perform t.login('ua');
  r := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1)), 'cash', 100000, t.id('A.customer'));
  v_sale := (r ->> 'id')::uuid;
  r := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1)), 'cash', 100000);
  v_walkin_sale := (r ->> 'id')::uuid;
  perform t.throws('receipt: refused when the customer has no email on file',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('A'), v_sale), '%no email address on file%');
  perform t.throws('receipt: refused for the Walk-in Customer',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('A'), v_walkin_sale), 'invalid');
  update public.customers set email = ' Ngozi@Example.test ' where id = t.id('A.customer');
  j := public.prepare_email('receipt', t.id('A'), v_sale);
  perform t.ok('receipt: goes to the customer''s saved address, tidied', (j ->> 'send')::boolean and j ->> 'to' = 'ngozi@example.test', j::text);
  perform t.eq('receipt: carries the sale as recorded', j #>> '{data,sale,receipt_no}', (select receipt_no from public.sales where id = v_sale));
  perform t.ok('receipt: carries the items', jsonb_array_length(j #> '{data,sale,items}') = 1);
  perform public.prepare_email('receipt', t.id('A'), v_sale);
  perform public.prepare_email('receipt', t.id('A'), v_sale);
  perform t.throws('receipt: a fourth copy is refused',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('A'), v_sale), 'conflict');

  perform t.login('ub');
  perform t.throws('receipt: another business cannot email Alpha''s sale',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('B'), v_sale), 'not_found');
  perform t.throws('receipt: nor by naming Alpha',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('A'), v_sale), 'forbidden');

  -- Staff (no Transactions page) may email a receipt for a sale they billed, not for anyone else's.
  perform t.login('us');
  perform t.throws('receipt: staff cannot email a sale they did not bill',
    format('select public.prepare_email(''receipt'', %L, %L)', t.id('A'), v_sale), 'not_found');
  r := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1)), 'cash', 100000, t.id('A.customer'));
  v_cashier_sale := (r ->> 'id')::uuid;
  j := public.prepare_email('receipt', t.id('A'), v_cashier_sale);
  perform t.ok('receipt: staff can email a sale they billed', (j ->> 'send')::boolean, j::text);
end $$;

-- The log: written by the gate, closed by the service role, read by the owner only.
do $$
declare v_log uuid; v_n bigint;
begin
  perform t.login('ua');
  select id into v_log from public.email_log where kind = 'welcome' and business_id = t.id('A');
  perform t.ok('email log: the owner sees their business''s emails', v_log is not null);
  perform t.eq('email log: every row the owner sees belongs to Alpha',
    (select count(*) from public.email_log where business_id is distinct from t.id('A')), 0::bigint);
  perform t.throws('email log: the owner cannot write to it',
    format('insert into public.email_log (business_id, kind, recipient, dedupe_key) values (%L, ''welcome'', ''x@y.test'', ''k'')', t.id('A')), '42501');
  perform t.throws('email log: the owner cannot edit it', 'update public.email_log set status = ''sent''', '42501');
  perform t.throws('finish_email: a signed-in person cannot call it',
    format('select public.finish_email(%L, ''sent'')', v_log), '42501');

  perform t.login('um');
  perform t.eq('email log: a manager (no Settings) sees none of it', (select count(*) from public.email_log), 0::bigint);
  perform t.login('ub');
  perform t.eq('email log: another business sees none of Alpha''s', (select count(*) from public.email_log where business_id = t.id('A')), 0::bigint);

  perform t.root();
  perform public.finish_email(v_log, 'sent', 'smtp', 'msg-1');
  perform t.eq('finish_email: marks the row sent', (select status from public.email_log where id = v_log), 'sent');
  perform t.ok('finish_email: stamps the time', (select sent_at is not null from public.email_log where id = v_log));
  perform public.finish_email(v_log, 'failed', 'smtp', null, 'late error');
  perform t.eq('finish_email: a finished row is not rewritten', (select status from public.email_log where id = v_log), 'sent');

  -- A failed send frees the key so the email can be tried again.
  select id into v_log from public.email_log where kind = 'payslip_ready' limit 1;
  perform public.finish_email(v_log, 'failed', 'smtp', null, 'connection refused');
  perform t.login('ua');
  perform t.ok('a failed email can be asked for again',
    (public.prepare_email('payslip_ready', t.id('A'), (select reference_id from public.email_log where id = v_log)) ->> 'send')::boolean);

  perform t.root();
  select count(*) into v_n from public.email_log where recipient like '%beta.test' and business_id = t.id('A');
  perform t.eq('no Alpha email was ever addressed to Beta', v_n, 0::bigint);
  perform t.ok('new functions: prepare_email is for signed-in people only',
    has_function_privilege('authenticated', 'public.prepare_email(text, uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.prepare_email(text, uuid, uuid)', 'execute'));
  perform t.ok('new functions: finish_email is for the service role only',
    has_function_privilege('service_role', 'public.finish_email(uuid, text, text, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.finish_email(uuid, text, text, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.finish_email(uuid, text, text, text, text)', 'execute'));
end $$;
