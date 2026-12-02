-- seed.sql (optional)
-- load_sample_data(business_id, store_id): Settings > "Load sample data".
-- Adds 12 items, 8 customers, 4 staff, 2 partners, 1 promotion, 30 days of
-- sales, 8 expenses and 3 paid payslips for the owner, so charts and tables
-- have something to show. Mirrors src/services/sampleData.*.
--
-- Owner only, once per business. Sales are back-dated history, so they are
-- written directly and do NOT take stock out: the catalogue keeps the healthy,
-- low and out-of-stock items the sample is meant to show.
-- Apply after the migrations. Safe to leave out of production.

create or replace function public.load_sample_data(p_business_id uuid, p_store_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_store_id uuid := p_store_id;
  v_tz text;
  v_owner public.staff_members;
  v_walk_in uuid;
  v_products uuid[];
  v_customers uuid[];
  v_billers jsonb;
  v_pid uuid;
  v_sales int := 0;
  v_day int;
  v_n int;
  v_lines int;
  v_k int;
  v_seed int;
  v_when timestamptz;
  v_sale_id uuid;
  v_seq bigint;
  v_subtotal numeric(14,2);
  v_cost numeric(14,2);
  v_discount numeric(14,2);
  v_total numeric(14,2);
  v_paid numeric(14,2);
  v_customer uuid;
  v_customer_name text;
  v_biller jsonb;
  v_method text;
  v_qty int;
  v_prod record;
  v_variant record;
  v_month date;
  i int;
begin
  if not app.is_owner(p_business_id) then
    perform app.fail('forbidden', 'Only the owner can load sample data.');
  end if;
  if v_store_id is null then
    select s.id into v_store_id from public.stores s
    where s.business_id = p_business_id and not s.archived order by s.created_at limit 1;
  end if;
  if not exists (select 1 from public.stores s where s.id = v_store_id and s.business_id = p_business_id) then
    perform app.fail('not_found', 'Store not found.');
  end if;
  -- Lock the settings row so two clicks cannot load the sample twice.
  perform 1 from public.business_settings bs where bs.business_id = p_business_id for update;
  if exists (select 1 from public.business_settings bs
             where bs.business_id = p_business_id and bs.sample_data_loaded_at is not null) then
    perform app.fail('conflict', 'Sample data has already been loaded for this business.');
  end if;

  select b.timezone into v_tz from public.businesses b where b.id = p_business_id;
  v_owner := app.my_staff(p_business_id);
  select c.id into v_walk_in from public.customers c where c.business_id = p_business_id and c.is_walk_in;

  perform set_config('app.skip_activity', 'on', true);
  perform app.set_movement('sample', null, null, 'Sample data');

  -- Items ----------------------------------------------------------------
  with ins as (
    insert into public.products (business_id, store_id, name, type, category, sku, cost_price, selling_price, quantity, reorder_level)
    values
      (p_business_id, v_store_id, 'Ankara Wrap Dress', 'product', 'Dresses', 'DR-ANK', 14000, 26500, 0, 3),
      (p_business_id, v_store_id, 'Linen Two-Piece Set', 'product', 'Sets', 'ST-LIN', 18500, 34000, 0, 2),
      (p_business_id, v_store_id, 'Adire Kimono', 'product', 'Outerwear', 'OW-ADR', 9500, 19000, 14, 4),
      (p_business_id, v_store_id, 'Leather Slide Sandals', 'product', 'Footwear', 'FW-SLD', 7200, 15500, 0, 3),
      (p_business_id, v_store_id, 'Beaded Clutch Bag', 'product', 'Accessories', 'AC-CLT', 5400, 12000, 9, 3),
      (p_business_id, v_store_id, 'Silk Head Scarf', 'product', 'Accessories', 'AC-SCF', 2100, 5500, 22, 6),
      (p_business_id, v_store_id, 'Brass Hoop Earrings', 'product', 'Jewellery', 'JW-HOP', 1800, 4800, 4, 5),
      (p_business_id, v_store_id, 'Cotton Lounge Shorts', 'product', 'Casual', 'CS-SHT', 3900, 8500, 0, 4),
      (p_business_id, v_store_id, 'Shea Body Butter 250g', 'product', 'Care', 'CR-SHB', 2600, 6000, 18, 5),
      (p_business_id, v_store_id, 'Hemming and Alterations', 'service', 'Tailoring', null, 800, 3500, 0, 0),
      (p_business_id, v_store_id, 'Made-to-Measure Fitting', 'service', 'Tailoring', null, 2500, 12000, 0, 0),
      (p_business_id, v_store_id, 'Gift Wrapping', 'service', 'Extras', null, 300, 1500, 0, 0)
    returning id, sku)
  select array_agg(id) into v_products from ins;

  insert into public.product_variants (business_id, product_id, name, options, stock, position)
  select p_business_id, p.id, v.name, v.options::jsonb, v.stock, v.pos
  from (values
    ('DR-ANK', 'S / Teal',  '{"Size": "S", "Colour": "Teal"}',  6, 1),
    ('DR-ANK', 'M / Teal',  '{"Size": "M", "Colour": "Teal"}',  2, 2),
    ('DR-ANK', 'L / Coral', '{"Size": "L", "Colour": "Coral"}', 0, 3),
    ('ST-LIN', 'M / Sand',  '{"Size": "M", "Colour": "Sand"}',  5, 1),
    ('ST-LIN', 'L / Olive', '{"Size": "L", "Colour": "Olive"}', 4, 2),
    ('FW-SLD', '38', '{"Size": "38"}', 3, 1),
    ('FW-SLD', '40', '{"Size": "40"}', 7, 2),
    ('FW-SLD', '42', '{"Size": "42"}', 1, 3)) as v(sku, name, options, stock, pos)
  join public.products p on p.business_id = p_business_id and p.store_id = v_store_id and p.sku = v.sku
                        and p.id = any (v_products);

  -- Customers ------------------------------------------------------------
  with ins as (
    insert into public.customers (business_id, name, phone, email, address, tag, created_at)
    select p_business_id, c.name, c.phone, c.email, c.address, c.tag, now() - make_interval(days => 40 - (c.n - 1) * 5)
    from (values
      (1, 'Ifeoma Nwachukwu', '+234 803 555 0142', null, '14 Palm Grove Close, Ikeja', 'Regular'),
      (2, 'Babajide Oyelaran', '+234 806 555 0177', 'jide.oyelaran@example.com', null, 'Wholesale'),
      (3, 'Halima Sadiq', '+234 809 555 0120', null, '7 Crescent Road, Wuse 2', null),
      (4, 'Tamuno Briggs', '+234 802 555 0166', null, null, 'Regular'),
      (5, 'Yetunde Afolabi', '+234 805 555 0191', 'yetunde.a@example.com', null, null),
      (6, 'Chidera Okonkwo', '+234 807 555 0135', null, null, null),
      (7, 'Mariam Lawal', '+234 808 555 0158', null, '22 Harbour View, Lekki', 'VIP'),
      (8, 'Emeka Anozie', '+234 801 555 0113', null, null, null)) as c(n, name, phone, email, address, tag)
    order by c.n
    returning id)
  select array_agg(id) into v_customers from ins;

  -- Staff: records only. Nobody can log in as them; they have no linked user.
  insert into public.staff_members (business_id, store_id, full_name, email, phone, role, account_status,
                                    monthly_salary, commission_rate, transport_allowance)
  values
    (p_business_id, v_store_id, 'Folasade Akintola', 'folasade@example.com', '+234 803 555 0201', 'manager', 'invite_pending', 180000, 1, 20000),
    (p_business_id, v_store_id, 'Kelechi Umeh', 'kelechi@example.com', '+234 806 555 0202', 'cashier', 'invite_pending', 95000, 2, 15000),
    (p_business_id, v_store_id, 'Zainab Bello', 'zainab@example.com', '+234 809 555 0203', 'staff', 'invite_pending', 80000, 2, 15000),
    (p_business_id, v_store_id, 'Dapo Ogunleye', 'dapo@example.com', null, 'staff', 'contract_pending', 80000, 0, 10000)
  on conflict (business_id, email) do nothing;

  insert into public.partners (business_id, name, kind, contact_name, phone)
  values (p_business_id, 'Balogun Textile Traders', 'supplier', 'Mr Adewale', '+234 803 555 0310'),
         (p_business_id, 'Swift Parcel Riders', 'vendor', 'Blessing', '+234 806 555 0321');

  insert into public.promotions (business_id, name, code, type, value)
  values (p_business_id, 'Month-end 10% off', 'MONTHEND10', 'percent', 10);

  -- 30 days of sales -------------------------------------------------------
  -- hashtext gives the same "random" history on every load.
  select jsonb_agg(jsonb_build_object('user_id', b.user_id, 'staff_id', b.id, 'name', b.full_name)) into v_billers
  from (select v_owner.user_id as user_id, v_owner.id as id, v_owner.full_name as full_name
        union all
        (select null::uuid, s.id, s.full_name from public.staff_members s
         where s.business_id = p_business_id and s.email in ('folasade@example.com', 'kelechi@example.com'))) b;

  for v_day in reverse 29..0 loop
    for v_n in 1..(1 + abs(hashtext('n:' || v_day)) % 4) loop
      v_seed := abs(hashtext('s:' || v_day || ':' || v_n));
      v_when := least(now() - interval '1 minute' * v_n,
                      (((now() at time zone v_tz)::date - v_day)::timestamp
                        + make_interval(hours => 9 + v_seed % 9, mins => (v_seed / 7) % 60)) at time zone v_tz);
      if v_seed % 100 >= 45 then
        v_customer := v_customers[1 + (v_seed / 3) % array_length(v_customers, 1)];
      else
        v_customer := v_walk_in;
      end if;
      select c.name into v_customer_name from public.customers c where c.id = v_customer;
      v_biller := v_billers -> ((v_seed / 11) % jsonb_array_length(v_billers));
      v_method := (array['cash', 'transfer', 'pos', 'card'])[1 + (v_seed / 13) % 4];

      v_seq := app.next_counter(p_business_id, 'receipt');
      insert into public.sales (business_id, store_id, receipt_seq, receipt_no, customer_id, customer_name, subtotal,
                                total, payment_status, billed_by_id, billed_by_staff_id, billed_by_name, created_at, updated_at)
      values (p_business_id, v_store_id, v_seq, 'RCP-' || lpad(v_seq::text, 6, '0'), v_customer, v_customer_name, 0,
              0, 'paid', (v_biller ->> 'user_id')::uuid, (v_biller ->> 'staff_id')::uuid, v_biller ->> 'name', v_when, v_when)
      returning id into v_sale_id;

      v_subtotal := 0; v_cost := 0;
      v_lines := 1 + (v_seed / 17) % 3;
      for v_k in 1..v_lines loop
        v_pid := v_products[1 + abs(hashtext('p:' || v_day || ':' || v_n || ':' || v_k)) % array_length(v_products, 1)];
        continue when exists (select 1 from public.sale_items si where si.sale_id = v_sale_id and si.product_id = v_pid);
        select * into v_prod from public.products p where p.id = v_pid;
        select * into v_variant from public.product_variants v where v.product_id = v_pid
        order by abs(hashtext(v.id::text || v_seed::text)) limit 1;
        v_qty := 1 + (v_seed / (19 + v_k)) % 2;
        insert into public.sale_items (business_id, sale_id, product_id, variant_id, name, variant_name, type,
                                       quantity, unit_price, unit_cost, line_total, position)
        values (p_business_id, v_sale_id, v_pid, v_variant.id, v_prod.name, v_variant.name, v_prod.type, v_qty,
                v_prod.selling_price, v_prod.cost_price, v_prod.selling_price * v_qty, v_k);
        v_subtotal := v_subtotal + v_prod.selling_price * v_qty;
        v_cost := v_cost + v_prod.cost_price * v_qty;
      end loop;

      v_discount := case when v_seed % 100 >= 85 then round(v_subtotal * 0.10, 2) else 0 end;
      v_total := v_subtotal - v_discount;
      -- A few named customers still owe part of their bill.
      v_paid := case when v_customer <> v_walk_in and (v_seed / 23) % 100 >= 88 then round(v_total / 2) else v_total end;
      update public.sales s
         set subtotal = v_subtotal, cost_total = v_cost, total = v_total,
             discount_type = case when v_discount > 0 then 'percent' end,
             discount_value = case when v_discount > 0 then 10 end,
             discount_amount = v_discount, amount_paid = v_paid, balance = v_total - v_paid,
             payment_status = case when v_paid >= v_total then 'paid' else 'partial' end, updated_at = v_when
       where s.id = v_sale_id;
      insert into public.sale_payments (business_id, sale_id, store_id, method, amount, paid_at, received_by)
      values (p_business_id, v_sale_id, v_store_id, case when v_paid < v_total then 'cash' else v_method end,
              v_paid, v_when, (v_biller ->> 'user_id')::uuid);
      v_sales := v_sales + 1;
    end loop;
  end loop;

  -- Expenses ---------------------------------------------------------------
  insert into public.expenses (business_id, store_id, description, category_id, amount, payment_method, expense_date, created_by_id)
  select p_business_id, v_store_id, e.description,
         coalesce((select c.id from public.expense_categories c where c.business_id = p_business_id and c.name = e.category),
                  (select c.id from public.expense_categories c where c.business_id = p_business_id order by c.created_at, c.name limit 1)),
         e.amount, e.method, (now() at time zone v_tz)::date - e.days_ago, v_uid
  from (values
    ('Shop rent, monthly', 'Rent', 150000, 27, 'transfer'),
    ('Generator diesel', 'Fuel and power', 38000, 22, 'cash'),
    ('Packaging bags and tags', 'Supplies', 21500, 18, 'card'),
    ('Delivery rider, week 2', 'Transport', 16000, 15, 'cash'),
    ('Sewing machine servicing', 'Repairs', 12000, 11, 'transfer'),
    ('Electricity top-up', 'Fuel and power', 25000, 8, 'transfer'),
    ('Delivery rider, week 4', 'Transport', 17500, 4, 'cash'),
    ('Cleaning supplies', 'Supplies', 6800, 1, 'cash')) as e(description, category, amount, days_ago, method);

  -- Three paid payslips for the owner ---------------------------------------
  for i in reverse 3..1 loop
    v_month := (date_trunc('month', now() at time zone v_tz) - make_interval(months => i))::date;
    insert into public.payslips (business_id, staff_id, period_start, period_end, base_salary, commission,
                                 transport_allowance, deductions, status, paid_at, paid_by)
    values (p_business_id, v_owner.id, v_month, (v_month + interval '1 month' - interval '1 day')::date,
            250000, 18000 + i * 3500, 20000, 12500, 'paid',
            (v_month + interval '1 month')::timestamp at time zone v_tz, v_uid)
    on conflict (staff_id, period_start, period_end) do nothing;
  end loop;

  update public.business_settings bs set sample_data_loaded_at = now() where bs.business_id = p_business_id;
  perform app.set_movement(null, null, null, null);
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(p_business_id, 'IMPORT', 'Sample Data', null,
    'Loaded sample data: 12 items, 8 customers, ' || v_sales || ' sales');
  return jsonb_build_object('items', 12, 'customers', 8, 'staff', 4, 'sales', v_sales, 'expenses', 8);
end;
$$;

revoke all on function public.load_sample_data(uuid, uuid) from public, anon;
grant execute on function public.load_sample_data(uuid, uuid) to authenticated, service_role;
