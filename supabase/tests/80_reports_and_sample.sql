-- Reports, onboarding state and the sample data loader.

do $$
declare j jsonb; r jsonb;
begin
  perform t.login('ub');
  r := public.load_sample_data(t.id('B'));
  perform t.eq('sample data: 12 items', (r ->> 'items')::int, 12);
  perform t.ok('sample data: between 30 and 120 sales over 30 days', (r ->> 'sales')::int between 30 and 120, r ->> 'sales');
  perform t.throws('sample data: loads once', format('select public.load_sample_data(%L)', t.id('B')), 'conflict');
  perform t.eq('sample data: 8 customers plus the two that were there', (select count(*) from public.customers), 10::bigint);
  perform t.eq('sample data: 4 staff plus the owner', (select count(*) from public.staff_members), 5::bigint);
  perform t.eq('sample data: 8 expenses', (select count(*) from public.expenses), 8::bigint);
  perform t.eq('sample data: 8 variants', (select count(*) from public.product_variants), 8::bigint);
  perform t.eq('sample data: stock levels are left as listed (history does not take stock out)',
    (select quantity from public.products where name = 'Adire Kimono'), 14);
  perform t.eq('sample data: every sale adds up (subtotal = sum of its lines)',
    (select count(*) from public.sales s where s.subtotal <> (select sum(i.line_total) from public.sale_items i where i.sale_id = s.id)), 0::bigint);
  perform t.eq('sample data: every sale balances (paid = sum of payments)',
    (select count(*) from public.sales s where s.amount_paid <> coalesce((select sum(p.amount) from public.sale_payments p where p.sale_id = s.id), 0)), 0::bigint);
  perform t.eq('sample data: receipt numbers stay sequential',
    (select max(receipt_seq) - count(*) from public.sales), 0::bigint);
  perform t.eq('sample data: none of it reached Alpha', (select count(*) from public.products where business_id <> t.id('B')), 0::bigint);

  j := public.get_dashboard_summary(t.id('B'), t.id('B.store'), now() - interval '30 days', now(), now() - interval '60 days', now() - interval '30 days');
  perform t.eq('dashboard: transactions match the sales table',
    (j ->> 'transactions')::bigint, (select count(*) from public.sales where status = 'completed' and created_at >= now() - interval '30 days'));
  perform t.eq('dashboard: net revenue matches the sales table',
    (j ->> 'net_revenue')::numeric, (select sum(total - tax_amount) from public.sales where status = 'completed' and created_at >= now() - interval '30 days'));
  perform t.eq('dashboard: trend adds up to the same revenue',
    (select sum((p ->> 'revenue')::numeric) from jsonb_array_elements(j -> 'trend') p),
    (select sum(total) from public.sales where status = 'completed' and created_at >= now() - interval '30 days'));
  perform t.ok('dashboard: at most five top items and customers', jsonb_array_length(j -> 'top_items') = 5 and jsonb_array_length(j -> 'top_customers') between 1 and 5);
  perform t.ok('dashboard: stock alerts list out-of-stock and low items', (j -> 'stock_alerts' ->> 'out')::int >= 2 and (j -> 'stock_alerts' ->> 'low')::int >= 2);
  perform t.eq('dashboard: business size counts the catalogue', (j -> 'business_size' ->> 'catalogue')::int, 13);
  perform t.eq('dashboard: revenue mix percentages add up', (j -> 'revenue_mix' ->> 'services_pct')::int + (j -> 'revenue_mix' ->> 'products_pct')::int, 100);

  j := public.get_inventory_summary(t.id('B'), t.id('B.store'));
  -- Listed stock x cost, variants included, plus the Beta Widget (28 x 50).
  perform t.eq('inventory summary: total cost value', (j ->> 'total_cost_value')::numeric,
    (14*9500 + 9*5400 + 22*2100 + 4*1800 + 18*2600 + (6+2+0)*14000 + (5+4)*18500 + (3+7+1)*7200 + 28*50)::numeric);
  perform t.eq('inventory summary: 13 active items', (j -> 'counts' ->> 'active')::int, 13);
  j := public.get_transactions_summary(t.id('B'), t.id('B.store'));
  perform t.eq('transactions summary: completed sales', (j ->> 'completed_sales')::bigint, (select count(*) from public.sales));
  j := public.get_customers_summary(t.id('B'));
  perform t.eq('customers summary: active customers', (j ->> 'active')::int, 10);
  j := public.get_expenses_summary(t.id('B'), t.id('B.store'));
  perform t.eq('expenses summary: total', (j ->> 'total')::numeric, 286800.00);
  j := public.get_profit_and_loss(t.id('B'), t.id('B.store'), now() - interval '31 days', now());
  perform t.eq('profit and loss: net = revenue - cost of goods - expenses',
    (j ->> 'net_profit')::numeric, (j ->> 'revenue')::numeric - (j ->> 'cost_of_goods')::numeric - (j ->> 'expenses')::numeric);
  perform t.ok('customers_with_stats: some customers owe a balance or none do, and spend is counted',
    (select sum(total_spend) from public.customers_with_stats) = (select sum(total) from public.sales));
  perform t.eq('staff summary: one active, three invite pending, one contract pending',
    public.get_staff_summary(t.id('B')), '{"active": 1, "invite_pending": 3, "contract_pending": 1, "deactivated": 0}'::jsonb);
  j := public.get_personal_summary(t.id('B'));
  perform t.ok('personal summary: points and badges from own sales', (j ->> 'points')::int >= 20 and j -> 'badges' ? 'First sale');
  perform t.eq('my payslips: three paid months for the owner', (select count(*) from public.payslips where status = 'paid'), 3::bigint);

  j := public.get_onboarding_state(t.id('B'));
  perform t.eq('onboarding: checklist ticks itself from real data',
    j -> 'checklist', '{"account": true, "first-sale": true, "customer": true, "staff": true}'::jsonb);
  perform t.eq('onboarding: second-store tools stay locked', (j -> 'unlocked' ->> 'stores')::boolean, false);
  update public.businesses set show_all_tools = true where id = t.id('B');
  perform t.eq('onboarding: "Show every tool now" unlocks the rest', (public.get_onboarding_state(t.id('B')) -> 'unlocked' ->> 'stores')::boolean, true);
end $$;

-- Tax collected and inclusive tax.
do $$
declare j jsonb; v uuid;
begin
  perform t.login('ua');
  perform t.eq('tax collected: grouped by rate, completed sales only',
    (select collected from public.get_tax_collected(t.id('A'), t.id('A.store'))),
    (select sum(tax_amount) from public.sales where status = 'completed'));
  update public.tax_rates set inclusive = true where id = t.id('A.vat');
  j := public.preview_sale_totals(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1)));
  perform t.eq('inclusive tax: the total stays at the shelf price', (j ->> 'total')::numeric, 1000.00);
  perform t.eq('inclusive tax: the tax inside the price is reported', (j ->> 'tax_amount')::numeric, 69.77);
  update public.tax_rates set inclusive = false where id = t.id('A.vat');
  perform t.eq('preview changes nothing', (select quantity from public.products where id = t.id('A.rice')), 35);
end $$;
