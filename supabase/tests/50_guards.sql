-- Rules that hold whoever asks: the Walk-in Customer, the owner, history.

do $$
declare v_walk uuid;
begin
  select id into v_walk from public.customers where business_id = t.id('A') and is_walk_in;
  perform t.login('ua');
  perform t.throws('Walk-in Customer cannot be deleted (owner, via the API)', format('delete from public.customers where id = %L', v_walk), 'The Walk-in Customer is built in and cannot be deleted.');
  perform t.throws('Walk-in Customer cannot be archived', format('update public.customers set archived = true where id = %L', v_walk), 'The Walk-in Customer is built in and stays active.');
  perform t.throws('Walk-in Customer cannot be renamed', format('update public.customers set name = ''Nobody'' where id = %L', v_walk), 'The Walk-in Customer cannot be renamed.');
  perform t.throws('Walk-in flag cannot be removed', format('update public.customers set is_walk_in = false where id = %L', v_walk), 'forbidden');
  insert into public.customers (business_id, name, is_walk_in, code) values (t.id('A'), 'Second walk-in?', true, 'WALK-IN-2');
  perform t.eq('a client cannot create a second Walk-in Customer (the flag is ignored)',
    (select count(*) from public.customers where business_id = t.id('A') and is_walk_in), 1::bigint);
  perform t.eq('customer codes are assigned by the server, in order',
    (select code from public.customers where name = 'Second walk-in?'), 'CUS-0002');
  perform t.root();
  perform t.throws('Walk-in Customer cannot be deleted (even by the service role)', format('delete from public.customers where id = %L', v_walk), 'The Walk-in Customer is built in and cannot be deleted.');
  perform t.eq('Walk-in Customer is still there', (select count(*) from public.customers where id = v_walk), 1::bigint);
end $$;

do $$
begin
  perform t.login('ua');
  perform t.throws('owner cannot be removed (by the owner)', format('delete from public.staff_members where id = %L', t.id('A.owner_staff')), 'The owner cannot be removed.');
  perform t.throws('owner cannot be deactivated', format('update public.staff_members set account_status = ''deactivated'' where id = %L', t.id('A.owner_staff')), 'The owner cannot be deactivated.');
  perform t.throws('owner''s role cannot be changed', format('update public.staff_members set role = ''staff'' where id = %L', t.id('A.owner_staff')), 'The owner''s role cannot be changed.');
  perform t.throws('nobody can be promoted to a second owner', format('update public.staff_members set role = ''owner'' where id = %L', t.id('A.manager_staff')), 'A business has one owner.');
  perform t.throws('a second owner cannot be inserted', format('insert into public.staff_members (business_id, store_id, full_name, email, role) values (%L, %L, ''O2'', ''o2@x.test'', ''owner'')', t.id('A'), t.id('A.store')), 'A business has one owner.');
  perform t.throws('business ownership cannot be handed over through the API', format('update public.businesses set owner_id = %L where id = %L', t.id('um'), t.id('A')), 'forbidden');
  perform t.eq('the owner permission row stays at everything',
    (select allowed from (select t.touched(format('update public.role_permissions set allowed = ''{}'' where business_id = %L and role = ''owner''', t.id('A')))) x,
       public.role_permissions where business_id = t.id('A') and role = 'owner'), array['*']);
  perform t.login('um');
  perform t.throws('owner cannot be removed (by a manager)', format('delete from public.staff_members where id = %L', t.id('A.owner_staff')), 'The owner cannot be removed.');
  perform t.root();
  perform t.throws('owner cannot be removed (even by the service role)', format('delete from public.staff_members where id = %L', t.id('A.owner_staff')), 'The owner cannot be removed.');
  perform t.eq('owner is still there', (select role from public.staff_members where id = t.id('A.owner_staff')), 'owner');
end $$;

do $$
begin
  perform t.login('ua');
  perform t.throws('an item that appears on a sale cannot be deleted', format('delete from public.products where id = %L', t.id('A.rice')), '23503');
  perform t.throws('a customer with sales cannot be deleted', format('delete from public.customers where id = %L', t.id('A.customer')), '23503');
  perform t.throws('an expense category in use cannot be deleted', 'delete from public.expense_categories where name = ''Fuel and power''', '23503');
  perform t.throws('staff with payslips cannot be deleted', format('delete from public.staff_members where id = %L', t.id('A.cashier_staff')), '23503');
  perform t.throws('the last open store cannot be archived',
    format('update public.stores set archived = true where business_id = %L', t.id('A')), 'A business needs at least one open store.');
  perform t.throws('subscription and trial dates cannot be changed by the owner', 'update public.subscriptions set trial_ends_at = now() + interval ''10 years'', plan = ''multi''', '42501');
  perform t.eq('owner can read the trial state', (select status from public.subscriptions where business_id = t.id('A')), 'trialing');
  perform t.eq('trial runs 14 days from sign-up',
    (select (trial_ends_at - trial_started_at) from public.subscriptions where business_id = t.id('A')), interval '14 days');
  perform t.eq('a new store gets a unique code and its settings row',
    (select count(*) from public.store_settings ss join public.stores s on s.id = ss.store_id where s.business_id = t.id('A') and s.code = 'IKEJ'), 1::bigint);
  perform t.eq('referral was recorded for the business that shared its code',
    (select count(*) from public.referrals where referrer_business_id = t.id('A')), 1::bigint);
end $$;

-- Every ordinary write is logged with the person who made it.
do $$
declare v uuid;
begin
  perform t.login('um');
  insert into public.partners (business_id, name, kind) values (t.id('A'), 'Logged Vendor', 'vendor') returning id into v;
  update public.partners set phone = '0800' where id = v;
  update public.partners set archived = true where id = v;
  update public.partners set archived = false where id = v;
  delete from public.partners where id = v;
  perform t.root();
  perform t.eq('activity log: insert, update, archive, restore, delete each write one entry',
    (select array_agg(action order by created_at, action) from public.activity_log where resource_id = v),
    (select array_agg(a order by a) from unnest(array['CREATE', 'UPDATE', 'ARCHIVE', 'RESTORE', 'DELETE']) a));
  perform t.eq('activity log: entries carry the acting user',
    (select count(*) from public.activity_log where resource_id = v and user_id = t.id('um') and user_name = 'Musa Manager' and user_email = 'musa@alpha.test'), 5::bigint);
  perform t.eq('activity log: sign-up wrote its entries',
    (select count(*) from public.activity_log where business_id = t.id('A') and user_id = t.id('ua') and action in ('CREATE', 'AUTH_ATTEMPT') and resource_type in ('Business', 'Session')), 2::bigint);
  perform t.eq('activity log: every business table has the logging trigger',
    (select count(*) from information_schema.columns c
      where c.table_schema = 'public' and c.column_name = 'business_id'
        and c.table_name not in ('activity_log', 'business_counters', 'stock_movements', 'sale_items', 'sale_tax_lines',
                                 'subscriptions', 'subscription_events', 'referral_codes', 'tool_record_lines', 'sale_drafts',
                                 'product_categories', 'customers_with_stats', 'products_with_stock',
                                 -- 0014: personal notification choices are not business records, and
                                 -- email_log is itself the record of what was sent.
                                 'notification_preferences', 'email_log')
        and not exists (select 1 from pg_trigger g where g.tgrelid = format('public.%I', c.table_name)::regclass and g.tgname = 'trg_log_activity')), 0::bigint);
end $$;
