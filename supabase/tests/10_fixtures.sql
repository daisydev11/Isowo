-- Two businesses, built through the same calls the app will make.
--   Alpha: owner (ua), manager (um), cashier (uc), staff (us), two stores,
--          and at least one row in every business table.
--   Beta:  owner (ub).
--   ux:    signed in, belongs to no business.

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', 'ada@alpha.test',   now(), '{"full_name": "Ada Owner"}'),
  ('a0000000-0000-4000-8000-000000000002', 'musa@alpha.test',  now(), '{"full_name": "Musa Manager"}'),
  ('a0000000-0000-4000-8000-000000000003', 'chi@alpha.test',   now(), '{"full_name": "Chi Cashier"}'),
  ('a0000000-0000-4000-8000-000000000004', 'sade@alpha.test',  now(), '{"full_name": "Sade Staff"}'),
  ('b0000000-0000-4000-8000-000000000001', 'bola@beta.test',   now(), '{"full_name": "Bola Owner"}'),
  ('c0000000-0000-4000-8000-000000000001', 'xavier@none.test', now(), '{"full_name": "Xavier Stranger"}'),
  ('c0000000-0000-4000-8000-000000000002', 'late@alpha.test',  null,  '{"full_name": "Unconfirmed Person"}');

select t.keep('ua', 'a0000000-0000-4000-8000-000000000001'), t.keep('um', 'a0000000-0000-4000-8000-000000000002'),
       t.keep('uc', 'a0000000-0000-4000-8000-000000000003'), t.keep('us', 'a0000000-0000-4000-8000-000000000004'),
       t.keep('ub', 'b0000000-0000-4000-8000-000000000001'), t.keep('ux', 'c0000000-0000-4000-8000-000000000001'),
       t.keep('uu', 'c0000000-0000-4000-8000-000000000002');

-- Alpha signs up.
do $$
declare r jsonb;
begin
  perform t.login('ua');
  r := public.create_business_for_new_user('Alpha Stores', 'Ada Owner', 'multi', '8035550100', '+234', '1 Marina Road, Lagos');
  perform t.keep('A', (r ->> 'business_id')::uuid), t.keep('A.store', (r ->> 'store_id')::uuid),
          t.keep('A.owner_staff', (r ->> 'staff_id')::uuid);
end $$;

-- Beta signs up with Alpha's referral code.
do $$
declare r jsonb; v_code text;
begin
  select code into v_code from public.referral_codes where business_id = t.id('A');
  perform t.login('ub');
  r := public.create_business_for_new_user('Beta Traders', 'Bola Owner', 'solo', null, null, null, v_code);
  perform t.keep('B', (r ->> 'business_id')::uuid), t.keep('B.store', (r ->> 'store_id')::uuid),
          t.keep('B.owner_staff', (r ->> 'staff_id')::uuid);
end $$;

-- Alpha's owner sets the business up through plain table writes (as the app will).
do $$
declare v uuid; v2 uuid;
begin
  perform t.login('ua');

  insert into public.stores (business_id, name) values (t.id('A'), 'Ikeja Branch') returning id into v;
  perform t.keep('A.store2', v);

  insert into public.staff_members (business_id, store_id, full_name, email, role, monthly_salary, commission_rate, transport_allowance)
  values (t.id('A'), t.id('A.store'), 'Musa Manager', 'musa@alpha.test', 'manager', 180000, 1, 20000) returning id into v;
  perform t.keep('A.manager_staff', v);
  insert into public.staff_members (business_id, store_id, full_name, email, role, monthly_salary, commission_rate, transport_allowance)
  values (t.id('A'), t.id('A.store'), 'Chi Cashier', 'chi@alpha.test', 'cashier', 95000, 2, 15000) returning id into v;
  perform t.keep('A.cashier_staff', v);
  insert into public.staff_members (business_id, store_id, full_name, email, role, monthly_salary)
  values (t.id('A'), t.id('A.store'), 'Sade Staff', 'sade@alpha.test', 'staff', 80000) returning id into v;
  perform t.keep('A.staff_staff', v);
  insert into public.staff_members (business_id, store_id, full_name, email, role)
  values (t.id('A'), t.id('A.store'), 'Unconfirmed Person', 'late@alpha.test', 'cashier');

  insert into public.custom_roles (business_id, name, allowed) values (t.id('A'), 'Stock keeper', '{dashboard,inventory}');
  insert into public.staff_store_access (business_id, staff_id, store_id) values (t.id('A'), t.id('A.manager_staff'), t.id('A.store2'));

  insert into public.customers (business_id, name, phone) values (t.id('A'), 'Ngozi Eze', '+234 803 555 0001') returning id into v;
  perform t.keep('A.customer', v);
  insert into public.partners (business_id, name, kind) values (t.id('A'), 'Balogun Textiles', 'supplier') returning id into v;
  perform t.keep('A.partner', v);

  -- Rice: 10 in stock, sells at 1,000, costs 600.
  insert into public.products (business_id, store_id, name, category, cost_price, selling_price, quantity, reorder_level)
  values (t.id('A'), t.id('A.store'), 'Rice 5kg', 'Food', 600, 1000, 10, 2) returning id into v;
  perform t.keep('A.rice', v);
  -- Shoes: variants. Size 40 has its own price.
  insert into public.products (business_id, store_id, name, category, cost_price, selling_price)
  values (t.id('A'), t.id('A.store'), 'Shoes', 'Footwear', 3000, 5000) returning id into v;
  perform t.keep('A.shoes', v);
  insert into public.product_variants (business_id, product_id, name, stock) values (t.id('A'), v, '38', 4) returning id into v2;
  perform t.keep('A.shoes38', v2);
  insert into public.product_variants (business_id, product_id, name, stock, selling_price, cost_price)
  values (t.id('A'), v, '40', 1, 5500, 3200) returning id into v2;
  perform t.keep('A.shoes40', v2);
  -- A service.
  insert into public.products (business_id, store_id, name, type, cost_price, selling_price)
  values (t.id('A'), t.id('A.store'), 'Delivery', 'service', 200, 500) returning id into v;
  perform t.keep('A.delivery', v);
  -- One unit only: the item the two cashiers fight over.
  insert into public.products (business_id, store_id, name, cost_price, selling_price, quantity)
  values (t.id('A'), t.id('A.store'), 'Last Lamp', 2000, 4000, 1) returning id into v;
  perform t.keep('A.lamp', v);
  insert into public.products (business_id, store_id, name, cost_price, selling_price, quantity)
  values (t.id('A'), t.id('A.store'), 'Bulk Soap', 100, 250, 5) returning id into v;
  perform t.keep('A.soap', v);

  insert into public.promotions (business_id, name, code, type, value) values (t.id('A'), 'Opening 5% off', 'OPEN5', 'percent', 5) returning id into v;
  perform t.keep('A.promo', v);
  insert into public.promotions (business_id, name, type, value, ends_at) values (t.id('A'), 'Ended promo', 'percent', 50, now() - interval '1 day') returning id into v;
  perform t.keep('A.promo_ended', v);
  insert into public.tax_rates (business_id, store_id, name, rate) values (t.id('A'), t.id('A.store'), 'VAT', 7.5) returning id into v;
  perform t.keep('A.vat', v);

  insert into public.expenses (business_id, store_id, description, category_id, amount, payment_method)
  select t.id('A'), t.id('A.store'), 'Generator diesel', c.id, 38000, 'cash'
  from public.expense_categories c where c.business_id = t.id('A') and c.name = 'Fuel and power';

  insert into public.bank_accounts (business_id, store_id, bank_name, account_name, account_number, is_default)
  values (t.id('A'), t.id('A.store'), 'Test Bank', 'Alpha Stores', '0123456789', true);
  insert into public.capital_assets (business_id, store_id, name, kind, amount) values (t.id('A'), t.id('A.store'), 'Opening capital', 'capital', 500000);
  insert into public.sale_drafts (business_id, store_id, name, lines) values (t.id('A'), t.id('A.store'), 'Mrs Eze, back later', '[]');
  update public.store_settings set attendance_enabled = true, opening_time = '00:00', late_after_minutes = 0, late_penalty = 500
  where store_id = t.id('A.store');

  insert into public.tool_records (business_id, store_id, kind, partner_id, party_name, status)
  values (t.id('A'), t.id('A.store'), 'purchase-order', t.id('A.partner'), 'Balogun Textiles', 'ordered') returning id into v;
  perform t.keep('A.po', v);
  insert into public.tool_record_lines (business_id, record_id, product_id, name, quantity, unit_price)
  values (t.id('A'), v, t.id('A.rice'), 'Rice 5kg', 20, 600);
  insert into public.tool_records (business_id, store_id, kind, dest_store_id, party_name, status)
  values (t.id('A'), t.id('A.store'), 'stock-transfer', t.id('A.store2'), 'Ikeja Branch', 'pending') returning id into v;
  perform t.keep('A.transfer', v);
  insert into public.tool_record_lines (business_id, record_id, product_id, name, quantity)
  values (t.id('A'), v, t.id('A.soap'), 'Bulk Soap', 2);
  insert into public.tool_record_lines (business_id, record_id, product_id, variant_id, name, quantity)
  values (t.id('A'), v, t.id('A.shoes'), t.id('A.shoes38'), 'Shoes 38', 1);
end $$;

-- Alpha's team accept their invites with their own logins.
do $$ begin perform t.login('um'); perform public.accept_staff_invite(t.id('A')); end $$;
do $$ begin perform t.login('uc'); perform public.accept_staff_invite(t.id('A')); end $$;
do $$ begin perform t.login('us'); perform public.accept_staff_invite(t.id('A')); end $$;

-- One row each in the tables added by 0014, so the tenant-isolation sweep has something to protect.
do $$
begin
  perform t.login('uc');
  insert into public.notification_preferences (business_id, staff_activity) values (t.id('A'), true);
  perform t.root();
  insert into public.email_log (business_id, requested_by, kind, recipient, dedupe_key, status, sent_at)
  values (t.id('A'), t.id('ua'), 'welcome', 'ada@alpha.test', 'fixture:welcome', 'sent', now());
end $$;

-- Beta gets a few rows of its own, so "can B see only B" is not an empty check.
do $$
declare v uuid;
begin
  perform t.login('ub');
  insert into public.products (business_id, store_id, name, cost_price, selling_price, quantity)
  values (t.id('B'), t.id('B.store'), 'Beta Widget', 50, 100, 30) returning id into v;
  perform t.keep('B.widget', v);
  insert into public.customers (business_id, name) values (t.id('B'), 'Beta Customer') returning id into v;
  perform t.keep('B.customer', v);
  perform public.complete_sale(t.id('B'), t.id('B.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('B.widget'), 'quantity', 1)), 'cash', 100);
end $$;
