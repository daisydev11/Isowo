-- Tenant isolation. Bola owns Beta and holds every permission there. She must
-- not be able to select, insert, update or delete a single row of Alpha's,
-- in any table. The same checks are repeated for a signed-in user who
-- belongs to no business at all.
--
-- The table list is read from the catalogue, so a table added later is
-- covered automatically (and fails here if it has no Row Level Security).

-- Keep one Alpha row per table (taken as the superuser) to try to re-insert later.
do $$
declare r record; v jsonb; v_col text;
begin
  for r in
    select c.relname as tbl,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'business_id' and not a.attisdropped) as has_business_id
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  loop
    v_col := case when r.tbl = 'businesses' then 'id'
                  when r.tbl = 'referrals' then 'referred_business_id'  -- Beta was referred by Alpha: use the mirror row below
                  when r.has_business_id then 'business_id' end;
    continue when v_col is null;
    if r.tbl = 'referrals' then
      execute 'select to_jsonb(x) from public.referrals x where referrer_business_id = $1 limit 1' into v using t.id('A');
    else
      execute format('select to_jsonb(x) from public.%I x where %I = $1 limit 1', r.tbl, v_col) into v using t.id('A');
    end if;
    if v is not null then
      insert into t.snap values (r.tbl, v) on conflict (tbl) do update set row_data = excluded.row_data;
    end if;
  end loop;
end $$;

create or replace function t.isolation(p_user text, p_label text) returns void language plpgsql as $$
declare
  r record;
  v_where text;
  v_seen bigint; v_rows bigint; v_before bigint; v_after bigint;
  v_cols text; v_row jsonb; v_state text; v_denied boolean;
  -- No client access at all, by design.
  c_closed constant text[] := array['business_counters', 'login_attempts', 'subscription_events'];
begin
  for r in
    select c.relname as tbl, c.relrowsecurity as rls,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'business_id' and not a.attisdropped) as has_business_id,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'id' and not a.attisdropped) as has_id
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  loop
    perform t.root();
    perform t.ok(format('%s: Row Level Security is on for %s', p_label, r.tbl), r.rls);
    v_where := case when r.tbl = 'businesses' then format('id = %L', t.id('A'))
                    when r.tbl = 'referrals' then format('referrer_business_id = %L', t.id('A'))
                    when r.tbl = 'profiles' then format('id = %L', t.id('ua'))
                    when r.has_business_id then format('business_id = %L', t.id('A'))
                    else 'true' end;
    execute format('select count(*) from public.%I where %s', r.tbl, v_where) into v_before;
    if r.tbl <> all (c_closed) or r.tbl = 'business_counters' then
      perform t.ok(format('%s: (test data) Alpha has rows in %s', p_label, r.tbl), v_before > 0);
    end if;

    perform t.login(p_user);

    -- SELECT
    begin
      execute format('select count(*) from public.%I where %s', r.tbl, v_where) into v_seen;
      perform t.ok(format('%s: cannot select Alpha''s rows in %s', p_label, r.tbl), v_seen = 0, v_seen || ' rows visible');
    exception when insufficient_privilege then
      perform t.ok(format('%s: cannot select Alpha''s rows in %s', p_label, r.tbl), true);
    end;

    -- UPDATE (a no-op assignment: it changes nothing but still needs the right to update)
    begin
      execute format('update public.%I set %I = %I where %s', r.tbl,
                     (select a.attname from pg_attribute a where a.attrelid = format('public.%I', r.tbl)::regclass
                        and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = '' order by a.attnum limit 1),
                     (select a.attname from pg_attribute a where a.attrelid = format('public.%I', r.tbl)::regclass
                        and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = '' order by a.attnum limit 1),
                     v_where);
      get diagnostics v_rows = row_count;
      perform t.ok(format('%s: cannot update Alpha''s rows in %s', p_label, r.tbl), v_rows = 0, v_rows || ' rows updated');
    exception when insufficient_privilege then
      perform t.ok(format('%s: cannot update Alpha''s rows in %s', p_label, r.tbl), true);
    end;

    -- DELETE
    begin
      execute format('delete from public.%I where %s', r.tbl, v_where);
      get diagnostics v_rows = row_count;
      perform t.ok(format('%s: cannot delete Alpha''s rows in %s', p_label, r.tbl), v_rows = 0, v_rows || ' rows deleted');
    exception when insufficient_privilege then
      perform t.ok(format('%s: cannot delete Alpha''s rows in %s', p_label, r.tbl), true);
    end;

    -- INSERT: a copy of a real Alpha row, with a fresh id so only the
    -- security rules (not a duplicate key) can stop it.
    select row_data into v_row from t.snap where tbl = r.tbl;
    if v_row is not null then
      if r.has_id then
        v_row := v_row || jsonb_build_object('id', gen_random_uuid());
      end if;
      if r.tbl = 'tool_records' then
        -- An open record, so the "closed records are frozen" rule does not answer first.
        v_row := v_row || jsonb_build_object('status', case when v_row ->> 'kind' = 'stock-transfer' then 'pending' else 'ordered' end);
      end if;
      select string_agg(quote_ident(a.attname), ', ') into v_cols
      from pg_attribute a where a.attrelid = format('public.%I', r.tbl)::regclass
        and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = '';
      v_denied := false; v_state := null;
      begin
        execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)', r.tbl, v_cols, v_cols, r.tbl) using v_row;
      exception when others then
        get stacked diagnostics v_state = returned_sqlstate;
        v_denied := true;
      end;
      perform t.ok(format('%s: cannot insert a row into Alpha''s %s', p_label, r.tbl), v_denied and v_state = '42501',
                   'insert ' || case when v_denied then 'failed with ' || v_state else 'succeeded' end);
    end if;

    perform t.root();
    execute format('select count(*) from public.%I where %s', r.tbl, v_where) into v_after;
    perform t.ok(format('%s: Alpha''s rows in %s are untouched', p_label, r.tbl), v_after = v_before, v_before || ' before, ' || v_after || ' after');
  end loop;
end $$;

do $$ begin perform t.isolation('ub', 'other business owner'); end $$;
do $$ begin perform t.isolation('ux', 'signed-in stranger'); end $$;

-- The same through the server functions, views and storage.
do $$
declare v_items jsonb := jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1));
        v_own jsonb := jsonb_build_array(jsonb_build_object('product_id', t.id('B.widget'), 'quantity', 1));
begin
  perform t.login('ub');
  perform t.ok('other business owner still sees their own business', (select count(*) from public.businesses) = 1 and (select count(*) from public.products) = 1);
  perform t.eq('views: customers_with_stats shows none of Alpha', (select count(*) from public.customers_with_stats where business_id = t.id('A')), 0::bigint);
  perform t.eq('views: products_with_stock shows none of Alpha', (select count(*) from public.products_with_stock where business_id = t.id('A')), 0::bigint);
  perform t.throws('rpc: cannot sell in Alpha', format('select public.complete_sale(%L, %L, %L, ''cash'', 5000)', t.id('A'), t.id('A.store'), v_items), 'forbidden');
  perform t.throws('rpc: cannot sell Alpha''s item from their own store', format('select public.complete_sale(%L, %L, %L, ''cash'', 5000)', t.id('B'), t.id('B.store'), v_items), 'not_found');
  perform t.throws('rpc: cannot sell their own item through Alpha''s store', format('select public.complete_sale(%L, %L, %L, ''cash'', 5000)', t.id('B'), t.id('A.store'), v_own), 'forbidden');
  perform t.throws('rpc: cannot bill Alpha''s customer', format('select public.complete_sale(%L, %L, %L, ''cash'', 5000, %L)', t.id('B'), t.id('B.store'), v_own, t.id('A.customer')), 'Choose a customer%');
  perform t.throws('rpc: cannot use Alpha''s promotion', format('select public.complete_sale(%L, %L, %L, ''cash'', 5000, null, null, %L)', t.id('B'), t.id('B.store'), v_own, t.id('A.promo')), 'not_found');
  perform t.throws('rpc: cannot preview Alpha''s prices', format('select public.preview_sale_totals(%L, %L, %L)', t.id('A'), t.id('A.store'), v_items), 'forbidden');
  perform t.throws('rpc: cannot take a payment on Alpha''s sale', format('select public.record_sale_payment(%L, ''cash'', 1)', t.id('A.sale1')), 'not_found');
  perform t.throws('rpc: cannot void Alpha''s sale', format('select public.void_sale(%L)', t.id('A.sale_credit')), 'not_found');
  perform t.throws('rpc: cannot return Alpha''s sale', format('select public.return_sale(%L)', t.id('A.sale_credit')), 'not_found');
  perform t.throws('rpc: cannot adjust Alpha''s stock', format('select public.adjust_stock(%L, 100)', t.id('A.rice')), 'not_found');
  perform t.throws('rpc: cannot receive Alpha''s purchase order', format('select public.receive_purchase_order(%L)', t.id('A.po')), 'not_found');
  perform t.throws('rpc: cannot complete Alpha''s transfer', format('select public.complete_stock_transfer(%L)', t.id('A.transfer')), 'not_found');
  perform t.throws('rpc: cannot clock in at Alpha', format('select public.clock_in(%L, %L)', t.id('A'), t.id('A.store')), 'forbidden');
  perform t.throws('rpc: cannot run Alpha''s payroll', format('select public.run_payroll(%L, current_date, current_date)', t.id('A')), 'forbidden');
  perform t.throws('rpc: cannot mark Alpha''s payslip paid', format('select public.mark_payslip_paid(%L)', t.id('A.payslip_manager')), 'not_found');
  perform t.throws('rpc: cannot open a register shift at Alpha', format('select public.open_register_shift(%L, %L, 0)', t.id('A'), t.id('A.store')), 'forbidden');
  perform t.throws('rpc: cannot read Alpha''s dashboard', format('select public.get_dashboard_summary(%L, %L, now() - interval ''30 days'', now())', t.id('A'), t.id('A.store')), 'forbidden');
  perform t.throws('rpc: cannot read Alpha''s onboarding state', format('select public.get_onboarding_state(%L)', t.id('A')), 'forbidden');
  perform t.throws('rpc: cannot write to Alpha''s Activity Log', format('select public.record_activity(%L, ''EXPORT'', ''Sale'')', t.id('A')), 'forbidden');
  perform t.throws('rpc: cannot load sample data into Alpha', format('select public.load_sample_data(%L)', t.id('A')), 'forbidden');
  perform t.eq('report: transactions summary of Alpha is empty', (public.get_transactions_summary(t.id('A')) ->> 'completed_sales')::int, 0);
  perform t.eq('report: inventory summary of Alpha is empty', (public.get_inventory_summary(t.id('A'), t.id('A.store')) ->> 'total_retail_value')::numeric, 0::numeric);
  perform t.eq('report: expenses summary of Alpha is empty', (public.get_expenses_summary(t.id('A'), t.id('A.store')) ->> 'count')::int, 0);
  perform t.eq('report: profit and loss of Alpha is empty', (public.get_profit_and_loss(t.id('A'), t.id('A.store'), now() - interval '30 days', now()) ->> 'revenue')::numeric, 0::numeric);
  perform t.eq('report: staff summary of Alpha is empty', (public.get_staff_summary(t.id('A')) ->> 'active')::int, 0);
  perform t.eq('report: customers summary of Alpha is empty', (public.get_customers_summary(t.id('A')) ->> 'active')::int, 0);
  perform t.eq('report: activity summary of Alpha is empty', (public.get_activity_summary(t.id('A')) ->> 'entries')::int, 0);
  perform t.eq('report: tax collected of Alpha is empty', (select count(*) from public.get_tax_collected(t.id('A'), t.id('A.store'))), 0::bigint);
  perform t.eq('report: leaderboard of Alpha is empty', (select count(*) from public.get_staff_leaderboard(t.id('A'))), 0::bigint);
  perform t.eq('report: Alpha payroll summary gives nothing', (public.get_my_payroll_summary(t.id('A')) ->> 'estimated_take_home')::numeric, 0::numeric);
  perform t.throws('cross-tenant reference: own expense cannot use Alpha''s category',
    format('insert into public.expenses (business_id, store_id, description, category_id, amount, payment_method) select %L, %L, ''x'', id, 5, ''cash'' from (select %L::uuid as id) c',
           t.id('B'), t.id('B.store'), (select id from public.expense_categories where business_id = t.id('A') limit 1)));
  perform t.throws('cross-tenant reference: own product cannot sit in Alpha''s store',
    format('insert into public.products (business_id, store_id, name) values (%L, %L, ''Plant'')', t.id('B'), t.id('A.store')));
  perform t.throws('cross-tenant reference: own staff cannot be given Alpha''s store',
    format('insert into public.staff_store_access (business_id, staff_id, store_id) values (%L, %L, %L)', t.id('B'), t.id('B.owner_staff'), t.id('A.store')));
end $$;

-- The owner of Alpha, for contrast, does see Alpha (so the checks above are not passing on an empty database).
do $$
begin
  perform t.login('ua');
  perform t.ok('Alpha''s owner sees Alpha''s sales', (select count(*) from public.sales) >= 5);
  perform t.eq('Alpha''s owner sees nothing of Beta', (select count(*) from public.sales where business_id = t.id('B')) + (select count(*) from public.products where business_id = t.id('B')), 0::bigint);
  perform t.ok('Alpha''s owner reads the Activity Log', (select count(*) from public.activity_log) > 10);
  perform t.eq('Alpha''s owner sees one business', (select count(*) from public.businesses), 1::bigint);
end $$;
