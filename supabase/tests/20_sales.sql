-- Sales: totals worked out on the server, stock out, payments, voids, returns,
-- receipt numbers, Activity Log.
-- Alpha's main store has VAT 7.5% (added on top). Rice: 1,000 each, 10 in stock.

-- 1. A plain cash sale by the cashier: 2 rice + 1 delivery, 10% discount.
--    subtotal 2,500; discount 250; taxable 2,250; VAT 168.75; total 2,418.75
do $$
declare s jsonb; v_seq bigint;
begin
  perform t.login('uc');
  s := public.complete_sale(t.id('A'), t.id('A.store'),
         jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 2),
                           jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1)),
         'cash', 999999, null, '{"type": "percent", "value": 10}');
  perform t.keep('A.sale1', (s ->> 'id')::uuid);
  perform t.eq('complete_sale: subtotal comes from catalogue prices', (s ->> 'subtotal')::numeric, 2500.00);
  perform t.eq('complete_sale: 10% discount', (s ->> 'discount_amount')::numeric, 250.00);
  perform t.eq('complete_sale: VAT 7.5% on the discounted amount', (s ->> 'tax_amount')::numeric, 168.75);
  perform t.eq('complete_sale: total', (s ->> 'total')::numeric, 2418.75);
  perform t.eq('complete_sale: cost of goods', (s ->> 'cost_total')::numeric, 1400.00);
  perform t.eq('complete_sale: overpayment is capped at the total', (s ->> 'amount_paid')::numeric, 2418.75);
  perform t.eq('complete_sale: payment status paid', s ->> 'payment_status', 'paid');
  perform t.eq('complete_sale: defaults to the Walk-in Customer', s ->> 'customer_name', 'Walk-in Customer');
  perform t.eq('complete_sale: billed by the signed-in person', s ->> 'billed_by_name', 'Chi Cashier');
  perform t.eq('complete_sale: returns two items', jsonb_array_length(s -> 'items'), 2);
  perform t.eq('complete_sale: returns one payment', jsonb_array_length(s -> 'payments'), 1);
  perform t.eq('complete_sale: returns one tax line', jsonb_array_length(s -> 'tax_lines'), 1);
  perform t.ok('complete_sale: receipt number looks like RCP-000001', s ->> 'receipt_no' ~ '^RCP-[0-9]{6}$');

  perform t.root();
  perform t.eq('complete_sale: rice stock 10 -> 8', (select quantity from public.products where id = t.id('A.rice')), 8);
  perform t.eq('complete_sale: stock movement written for the product line',
    (select quantity_change from public.stock_movements where reference_id = t.id('A.sale1') and product_id = t.id('A.rice')), -2);
  perform t.eq('complete_sale: movement is labelled as a sale',
    (select movement_type from public.stock_movements where reference_id = t.id('A.sale1')), 'sale');
  perform t.eq('complete_sale: no stock movement for the service line',
    (select count(*) from public.stock_movements where reference_id = t.id('A.sale1')), 1::bigint);
  perform t.eq('complete_sale: Activity Log has one SALE entry with the acting user',
    (select count(*) from public.activity_log where resource_id = t.id('A.sale1') and action = 'SALE'
       and user_id = t.id('uc') and user_name = 'Chi Cashier' and user_email = 'chi@alpha.test'), 1::bigint);
  perform t.eq('complete_sale: no duplicate generic log entries for the sale''s stock update',
    (select count(*) from public.activity_log where resource_id = t.id('A.rice') and action = 'UPDATE'), 0::bigint);
end $$;

-- 2. Prices sent by the client are ignored.
do $$
declare s jsonb;
begin
  perform t.login('uc');
  s := public.complete_sale(t.id('A'), t.id('A.store'),
         jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1,
                                              'unit_price', 1, 'unitPrice', 1, 'line_total', 1, 'unit_cost', 0)),
         'cash', 5000);
  perform t.eq('client-supplied unit price is ignored (unit price)', (s -> 'items' -> 0 ->> 'unit_price')::numeric, 1000.00);
  perform t.eq('client-supplied unit price is ignored (total 1,000 + VAT)', (s ->> 'total')::numeric, 1075.00);
  perform t.eq('client-supplied cost is ignored', (s ->> 'cost_total')::numeric, 600.00);
  perform t.throws('preview: a negative quantity is rejected',
    format('select public.preview_sale_totals(%L, %L, %L)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', -3))), 'invalid');
  perform t.throws('complete_sale: a fractional quantity is rejected',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 100)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 0.001))), 'invalid');
  perform t.throws('complete_sale: an empty cart is rejected',
    format('select public.complete_sale(%L, %L, ''[]'', ''cash'', 100)', t.id('A'), t.id('A.store')), 'invalid');
  perform t.throws('complete_sale: a discount cannot make the total negative (percent is capped at 100)',
    format('select 1 / (case when ((public.preview_sale_totals(%L, %L, %L, %L)) ->> ''total'')::numeric >= 0 then 0 else 1 end)',
           t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1)), '{"type":"percent","value":5000}'),
    '22012');
end $$;

-- 3. Overselling is rejected and nothing is written.
do $$
declare v_before bigint;
begin
  perform t.root();
  select count(*) into v_before from public.sales where business_id = t.id('A');
  perform t.login('uc');
  perform t.throws('overselling is rejected with a clear message',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 99999)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 8))), 'Only 7 left of Rice 5kg.');
  perform t.throws('overselling is rejected with code insufficient_stock',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 99999)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 8))), 'insufficient_stock');
  perform t.throws('overselling split across two lines of the same item is still rejected',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 99999)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 4),
                             jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 4))), 'insufficient_stock');
  perform t.throws('overselling a variant is rejected',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 99999)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.shoes'), 'variant_id', t.id('A.shoes40'), 'quantity', 2))),
    'Only 1 left of Shoes (40).');
  perform t.root();
  perform t.eq('rejected sales leave stock unchanged', (select quantity from public.products where id = t.id('A.rice')), 7);
  perform t.eq('rejected sales leave no sale behind', (select count(*) from public.sales where business_id = t.id('A')), v_before);
end $$;

-- 4. Variants, promotion, named customer, part payment, later payment.
--    Shoes 40 at its own price 5,500 x1 + Shoes 38 at 5,000 x1 = 10,500
--    promotion 5% = 525; taxable 9,975; VAT 748.13 (rounded); total 10,723.13
do $$
declare s jsonb;
begin
  perform t.login('uc');
  perform t.throws('an item with variants needs a variant',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 99999)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.shoes'), 'quantity', 1))), 'Choose an option for Shoes.');
  perform t.throws('walk-in customers cannot buy on credit',
    format('select public.complete_sale(%L, %L, %L, ''credit'', 0)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1))), 'Save the customer first%');

  s := public.complete_sale(t.id('A'), t.id('A.store'),
         jsonb_build_array(jsonb_build_object('productId', t.id('A.shoes'), 'variantId', t.id('A.shoes40'), 'quantity', 1),
                           jsonb_build_object('product_id', t.id('A.shoes'), 'variant_id', t.id('A.shoes38'), 'quantity', 1)),
         'transfer', 4000, t.id('A.customer'), null, t.id('A.promo'), 'Paying the rest on Friday');
  perform t.keep('A.sale_credit', (s ->> 'id')::uuid);
  perform t.eq('variant price overrides the item price', (s ->> 'subtotal')::numeric, 10500.00);
  perform t.eq('live promotion is applied', (s ->> 'promotion_amount')::numeric, 525.00);
  perform t.eq('total with promotion and VAT', (s ->> 'total')::numeric, 10723.13);
  perform t.eq('part payment: status partial', s ->> 'payment_status', 'partial');
  perform t.eq('part payment: balance', (s ->> 'balance')::numeric, 6723.13);

  s := public.complete_sale(t.id('A'), t.id('A.store'),
         jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 2)),
         'cash', 5000, null, null, t.id('A.promo_ended'));
  perform t.eq('a promotion that has ended gives no discount', (s ->> 'discount_amount')::numeric, 0.00);
  perform t.eq('services sell without stock', (s ->> 'total')::numeric, 1075.00);

  s := public.record_sale_payment(t.id('A.sale_credit'), 'cash', 1000, 'till');
  perform t.eq('record_sale_payment: balance goes down', (s ->> 'balance')::numeric, 5723.13);
  perform t.eq('record_sale_payment: still partial', s ->> 'payment_status', 'partial');
  s := public.record_sale_payment(t.id('A.sale_credit'), 'pos', 999999);
  perform t.eq('record_sale_payment: an overpayment is capped at the balance', (s ->> 'amount_paid')::numeric, 10723.13);
  perform t.eq('record_sale_payment: now paid', s ->> 'payment_status', 'paid');
  perform t.eq('record_sale_payment: three payments on the sale', jsonb_array_length(s -> 'payments'), 3);
  perform t.throws('record_sale_payment: nothing more to pay',
    format('select public.record_sale_payment(%L, ''cash'', 10)', t.id('A.sale_credit')), 'Enter an amount above zero.');

  perform t.root();
  perform t.eq('variant stock: size 40 1 -> 0', (select stock from public.product_variants where id = t.id('A.shoes40')), 0);
  perform t.eq('variant stock: size 38 4 -> 3', (select stock from public.product_variants where id = t.id('A.shoes38')), 3);
  perform t.eq('later payments are in the Activity Log',
    (select count(*) from public.activity_log where resource_id = t.id('A.sale_credit') and summary like 'Payment of%'), 2::bigint);
end $$;

-- 5. A retried request with the same client_ref does not sell twice.
do $$
declare s1 jsonb; s2 jsonb; v_ref uuid := gen_random_uuid();
begin
  perform t.login('uc');
  s1 := public.complete_sale(t.id('A'), t.id('A.store'),
          jsonb_build_array(jsonb_build_object('product_id', t.id('A.soap'), 'quantity', 1)), 'cash', 9999, p_client_ref => v_ref);
  s2 := public.complete_sale(t.id('A'), t.id('A.store'),
          jsonb_build_array(jsonb_build_object('product_id', t.id('A.soap'), 'quantity', 1)), 'cash', 9999, p_client_ref => v_ref);
  perform t.eq('a retried sale (same client_ref) returns the first sale', s2 ->> 'id', s1 ->> 'id');
  perform t.root();
  perform t.eq('a retried sale takes stock out once', (select quantity from public.products where id = t.id('A.soap')), 4);
end $$;

-- 6. Void and return put stock back. The cashier may not void; the manager may.
do $$
declare s jsonb;
begin
  perform t.login('uc');
  perform t.throws('cashier cannot void a sale', format('select public.void_sale(%L)', t.id('A.sale1')), 'forbidden');
  perform t.throws('cashier cannot return a sale', format('select public.return_sale(%L)', t.id('A.sale1')), 'forbidden');

  perform t.login('um');
  s := public.void_sale(t.id('A.sale1'), 'Rang up twice');
  perform t.eq('void_sale: status voided', s ->> 'status', 'voided');
  perform t.throws('void_sale: cannot void twice', format('select public.void_sale(%L)', t.id('A.sale1')), 'This sale has already been voided or returned.');
  perform t.throws('record_sale_payment: a voided sale takes no payment',
    format('select public.record_sale_payment(%L, ''cash'', 10)', t.id('A.sale1')), 'This sale is no longer open.');
  s := public.return_sale(t.id('A.sale_credit'), 'Wrong size');
  perform t.eq('return_sale: status returned', s ->> 'status', 'returned');

  perform t.root();
  perform t.eq('void restores product stock (7 + 2 = 9)', (select quantity from public.products where id = t.id('A.rice')), 9);
  perform t.eq('void writes a stock movement', (select quantity_change from public.stock_movements
     where reference_id = t.id('A.sale1') and movement_type = 'void'), 2);
  perform t.eq('return restores variant stock (size 40 back to 1)', (select stock from public.product_variants where id = t.id('A.shoes40')), 1);
  perform t.eq('return restores variant stock (size 38 back to 4)', (select stock from public.product_variants where id = t.id('A.shoes38')), 4);
  perform t.eq('void and return are recorded', (select count(*) from public.sale_returns where business_id = t.id('A')), 2::bigint);
  perform t.eq('return records the refund due', (select refund_amount from public.sale_returns where sale_id = t.id('A.sale_credit')), 10723.13);
  perform t.eq('void is in the Activity Log with the manager''s name',
    (select user_name from public.activity_log where resource_id = t.id('A.sale1') and summary like 'Voided%'), 'Musa Manager');
end $$;

-- 7. Receipt numbers: sequential per business, no gaps after rejected sales, independent between businesses.
do $$
declare v_a bigint[]; v_b bigint[]; s jsonb;
begin
  perform t.login('ub');
  s := public.complete_sale(t.id('B'), t.id('B.store'),
         jsonb_build_array(jsonb_build_object('product_id', t.id('B.widget'), 'quantity', 1)), 'cash', 100);
  perform t.eq('receipt numbers: Beta has its own sequence', s ->> 'receipt_no', 'RCP-000002');
  perform t.root();
  select array_agg(receipt_seq order by created_at, receipt_seq) into v_a from public.sales where business_id = t.id('A');
  select array_agg(receipt_seq order by created_at, receipt_seq) into v_b from public.sales where business_id = t.id('B');
  perform t.eq('receipt numbers: Alpha runs 1..n with no gaps (rejected sales used no number)',
    v_a, (select array_agg(g::bigint) from generate_series(1, array_length(v_a, 1)) g));
  perform t.eq('receipt numbers: Beta runs 1..n with no gaps', v_b, array[1, 2]::bigint[]);
  perform t.eq('receipt numbers: text matches the sequence',
    (select count(*) from public.sales where receipt_no <> 'RCP-' || lpad(receipt_seq::text, 6, '0')), 0::bigint);
end $$;

-- 8. Sales tables cannot be written directly, even by the owner.
do $$
begin
  perform t.login('ua');
  perform t.throws('owner cannot insert a sale directly',
    format('insert into public.sales (business_id, store_id, receipt_seq, receipt_no, customer_id, customer_name, subtotal, total, payment_status, billed_by_name)
            select %L, %L, 999, ''RCP-999999'', id, name, 0, 0, ''paid'', ''x'' from public.customers where is_walk_in', t.id('A'), t.id('A.store')), '42501');
  perform t.throws('owner cannot edit a sale total directly', format('update public.sales set total = 1 where id = %L', t.id('A.sale1')), '42501');
  perform t.throws('owner cannot delete a sale', format('delete from public.sales where id = %L', t.id('A.sale1')), '42501');
  perform t.throws('owner cannot insert a payment directly',
    format('insert into public.sale_payments (business_id, sale_id, store_id, method, amount) values (%L, %L, %L, ''cash'', 5)', t.id('A'), t.id('A.sale1'), t.id('A.store')), '42501');
  perform t.throws('owner cannot rewrite the stock audit trail', 'delete from public.stock_movements', '42501');
  perform t.throws('owner cannot edit the Activity Log', 'update public.activity_log set summary = ''x''', '42501');
  perform t.throws('owner cannot delete from the Activity Log', 'delete from public.activity_log', '42501');
  perform t.throws('owner cannot move the receipt counter', 'update public.business_counters set value = 0', '42501');
end $$;

-- 9. Register shift: expected cash is worked out on the server.
do $$
declare r public.register_shifts; s jsonb;
begin
  perform t.login('uc');
  r := public.open_register_shift(t.id('A'), t.id('A.store'), 10000);
  perform t.throws('only one open shift per store', format('select public.open_register_shift(%L, %L, 1)', t.id('A'), t.id('A.store')), 'conflict');
  s := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 2)), 'cash', 9999);
  s := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 2)), 'pos', 9999);
  r := public.close_register_shift(r.id, 11000);
  perform t.eq('register shift: expected cash = float + cash sales only', r.expected_cash, 11075.00);
  perform t.eq('register shift: variance', r.variance, -75.00);
  perform t.root();
  perform t.eq('register shift: open and close are in the Activity Log',
    (select count(*) from public.activity_log where resource_id = r.id and action in ('CASH_REGISTER_OPEN', 'CASH_REGISTER_CLOSE')), 2::bigint);
end $$;
