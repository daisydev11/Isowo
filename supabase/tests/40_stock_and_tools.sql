-- Stock adjustments, purchase orders, stock transfers, the stock audit trail.

do $$
declare j jsonb;
begin
  perform t.login('um');
  j := public.adjust_stock(t.id('A.rice'), 5, null, 'Found in the back room');
  perform t.eq('adjust_stock: adds (9 + 5)', (j ->> 'quantity')::int, 14);
  perform t.throws('adjust_stock: cannot go below zero', format('select public.adjust_stock(%L, -500)', t.id('A.rice')), 'insufficient_stock');
  perform t.throws('adjust_stock: an item with variants needs the variant', format('select public.adjust_stock(%L, 1)', t.id('A.shoes')), 'Choose which variant%');
  perform t.throws('adjust_stock: services carry no stock', format('select public.adjust_stock(%L, 1)', t.id('A.delivery')), 'Services do not carry stock.');
  j := public.adjust_stock(t.id('A.shoes'), -1, t.id('A.shoes38'), 'Damaged');
  perform t.root();
  perform t.eq('adjust_stock: variant 4 - 1', (select stock from public.product_variants where id = t.id('A.shoes38')), 3);
  perform t.eq('adjust_stock: movement with reason and who did it',
    (select count(*) from public.stock_movements where product_id = t.id('A.rice') and movement_type = 'adjustment'
       and quantity_change = 5 and quantity_after = 14 and reason = 'Found in the back room' and created_by = t.id('um')), 1::bigint);
  perform t.eq('adjust_stock: in the Activity Log',
    (select count(*) from public.activity_log where resource_id = t.id('A.rice') and summary = 'Stock added to Rice 5kg'), 1::bigint);

  -- A direct edit of the quantity (the item form) is still caught by the audit trail.
  perform t.login('um');
  update public.products set quantity = 15 where id = t.id('A.rice');
  perform t.root();
  perform t.eq('a direct stock edit is logged as manual_edit',
    (select quantity_change from public.stock_movements where product_id = t.id('A.rice') and movement_type = 'manual_edit'), 1);
  perform t.eq('new items get an opening movement',
    (select quantity_change from public.stock_movements where product_id = t.id('A.lamp') and movement_type = 'opening'), 1);
  perform t.eq('stock on hand always equals the sum of its movements',
    (select count(*) from public.products p where p.business_id = t.id('A') and p.type = 'product'
       and p.quantity <> coalesce((select sum(m.quantity_change) from public.stock_movements m where m.product_id = p.id and m.variant_id is null), 0)), 0::bigint);
  perform t.eq('variant stock always equals the sum of its movements',
    (select count(*) from public.product_variants v where v.business_id = t.id('A')
       and v.stock <> coalesce((select sum(m.quantity_change) from public.stock_movements m where m.variant_id = v.id), 0)), 0::bigint);
end $$;

-- Purchase order.
do $$
declare j jsonb;
begin
  perform t.login('um');
  perform t.eq('purchase order: number assigned by the server', (select number from public.tool_records where id = t.id('A.po')), 'PO-0001');
  perform t.eq('purchase order: total kept in step with its lines', (select total from public.tool_records where id = t.id('A.po')), 12000.00);
  perform t.throws('purchase order: cannot be marked received by a plain update (stock would not move)',
    format('update public.tool_records set status = ''received'' where id = %L', t.id('A.po')), 'Use Receive order%');
  perform t.eq('purchase order: the total cannot be set by hand',
    (select total from (select t.touched(format('update public.tool_records set total = 1 where id = %L', t.id('A.po')))) x,
       public.tool_records where id = t.id('A.po')), 12000.00);
  j := public.receive_purchase_order(t.id('A.po'));
  perform t.eq('receive_purchase_order: status received', j ->> 'status', 'received');
  perform t.throws('receive_purchase_order: only once', format('select public.receive_purchase_order(%L)', t.id('A.po')), 'This order has already been received.');
  perform t.throws('a received order''s lines are frozen',
    format('update public.tool_record_lines set quantity = 1 where record_id = %L', t.id('A.po')), 'This record is closed%');
  perform t.root();
  perform t.eq('receive_purchase_order: stock in (15 + 20)', (select quantity from public.products where id = t.id('A.rice')), 35);
  perform t.eq('receive_purchase_order: movement labelled purchase',
    (select quantity_change from public.stock_movements where reference_id = t.id('A.po') and movement_type = 'purchase'), 20);
  perform t.login('uc');
  perform t.eq('cashier (no inventory permission) sees no purchase orders', (select count(*) from public.tool_records where kind = 'purchase-order'), 0::bigint);
end $$;

-- Stock transfer: soap x2 and shoes 38 x1 from the main store to Ikeja.
do $$
declare j jsonb; v_target uuid;
begin
  perform t.login('um');
  j := public.complete_stock_transfer(t.id('A.transfer'));
  perform t.eq('complete_stock_transfer: status completed', j ->> 'status', 'completed');
  perform t.throws('complete_stock_transfer: only once', format('select public.complete_stock_transfer(%L)', t.id('A.transfer')), 'This transfer is already closed.');
  perform t.root();
  perform t.eq('transfer: soap leaves the sending store (4 - 2)', (select quantity from public.products where id = t.id('A.soap')), 2);
  perform t.eq('transfer: soap is created in the receiving store with the units',
    (select quantity from public.products where store_id = t.id('A.store2') and name = 'Bulk Soap'), 2);
  perform t.eq('transfer: variant leaves the sending store (3 - 1)', (select stock from public.product_variants where id = t.id('A.shoes38')), 2);
  select id into v_target from public.products where store_id = t.id('A.store2') and name = 'Shoes';
  perform t.eq('transfer: variant arrives in the receiving store',
    (select stock from public.product_variants where product_id = v_target and name = '38'), 1);
  perform t.eq('transfer: other variants are created empty', (select stock from public.product_variants where product_id = v_target and name = '40'), 0);
  perform t.eq('transfer: out and in movements written',
    (select array_agg(movement_type order by movement_type) from (select distinct movement_type from public.stock_movements where reference_id = t.id('A.transfer')) m),
    array['transfer_in', 'transfer_out']);
end $$;

-- A transfer that asks for more than there is fails as a whole.
do $$
declare v uuid;
begin
  perform t.login('um');
  insert into public.tool_records (business_id, store_id, kind, dest_store_id, party_name, status)
  values (t.id('A'), t.id('A.store'), 'stock-transfer', t.id('A.store2'), 'Ikeja Branch', 'pending') returning id into v;
  insert into public.tool_record_lines (business_id, record_id, product_id, name, quantity) values
    (t.id('A'), v, t.id('A.rice'), 'Rice 5kg', 1), (t.id('A'), v, t.id('A.soap'), 'Bulk Soap', 99);
  perform t.throws('transfer: short stock fails with a clear message',
    format('select public.complete_stock_transfer(%L)', v), 'Not enough Bulk Soap in stock to send 99.');
  perform t.root();
  perform t.eq('transfer: a failed transfer moves nothing', (select quantity from public.products where id = t.id('A.rice')), 35);
  perform t.login('um');
  perform t.throws('transfer: a record cannot point at another business''s store',
    format('insert into public.tool_records (business_id, store_id, kind, dest_store_id, party_name, status) values (%L, %L, ''stock-transfer'', %L, ''x'', ''pending'')',
           t.id('A'), t.id('A.store'), t.id('B.store')), '23503');
end $$;
