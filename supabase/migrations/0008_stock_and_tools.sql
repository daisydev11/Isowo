-- 0008_stock_and_tools.sql
-- Stock adjustments, receiving purchase orders, completing stock transfers.

-- Internal. Adds to or takes from one item's stock under a row lock.
-- Callers have already checked permission. The stock trigger writes the movement.
create or replace function app.change_stock(p_business_id uuid, p_product_id uuid, p_variant_id uuid, p_delta int)
returns void
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_p public.products;
  v_stock int;
begin
  select * into v_p from public.products p
  where p.id = p_product_id and p.business_id = p_business_id for update;
  if not found then
    perform app.fail('not_found', 'Item not found.');
  end if;
  if v_p.type = 'service' then
    perform app.fail('invalid', 'Services do not carry stock.');
  end if;
  if exists (select 1 from public.product_variants v where v.product_id = v_p.id) then
    select v.stock into v_stock from public.product_variants v
    where v.id = p_variant_id and v.product_id = v_p.id for update;
    if not found then
      perform app.fail('invalid', 'Choose which variant of ' || v_p.name || ' to adjust.');
    end if;
    if v_stock + p_delta < 0 then
      perform app.fail('insufficient_stock', 'Only ' || v_stock || ' left of ' || v_p.name || '.');
    end if;
    update public.product_variants v set stock = v.stock + p_delta where v.id = p_variant_id;
  else
    if p_variant_id is not null then
      perform app.fail('invalid', v_p.name || ' has no variants.');
    end if;
    if v_p.quantity + p_delta < 0 then
      perform app.fail('insufficient_stock', 'Only ' || v_p.quantity || ' left of ' || v_p.name || '.');
    end if;
    update public.products p set quantity = p.quantity + p_delta where p.id = v_p.id;
  end if;
end;
$$;

-- Adds to or takes from stock. Pass a variant id for items with variants.
-- Returns the item with its variants.
create or replace function public.adjust_stock(
  p_product_id uuid,
  p_delta      integer,
  p_variant_id uuid default null,
  p_reason     text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_p public.products;
begin
  perform app.require_user();
  select * into v_p from public.products p where p.id = p_product_id;
  if not found or not app.can(v_p.business_id, 'inventory') or not app.has_store(v_p.business_id, v_p.store_id) then
    perform app.fail('not_found', 'Item not found.');
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000 then
    perform app.fail('invalid', 'Enter how many units to add or remove.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  perform app.set_movement('adjustment', null, null, nullif(btrim(left(coalesce(p_reason, ''), 300)), ''));
  perform app.change_stock(v_p.business_id, v_p.id, p_variant_id, p_delta);
  perform app.set_movement(null, null, null, null);
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_p.business_id, 'UPDATE', 'Inventory', v_p.id,
    'Stock ' || case when p_delta >= 0 then 'added to ' else 'removed from ' end || v_p.name,
    jsonb_build_object('delta', p_delta, 'reason', p_reason));

  return (select to_jsonb(p) || jsonb_build_object('variants',
            coalesce((select jsonb_agg(to_jsonb(v) order by v.position, v.created_at)
                      from public.product_variants v where v.product_id = p.id), '[]'::jsonb))
          from public.products p where p.id = v_p.id);
end;
$$;

-- Internal. A tool record with its lines.
create or replace function app.tool_record_json(p_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select to_jsonb(r) || jsonb_build_object('lines',
    coalesce((select jsonb_agg(to_jsonb(l) order by l.position, l.id)
              from public.tool_record_lines l where l.record_id = r.id), '[]'::jsonb))
  from public.tool_records r where r.id = p_id;
$$;

-- Marks a purchase order as received and adds every catalogue line to stock.
create or replace function public.receive_purchase_order(p_record_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_r public.tool_records;
  l record;
begin
  perform app.require_user();
  select * into v_r from public.tool_records r where r.id = p_record_id for update;
  if not found or not app.can_tool(v_r.business_id, v_r.kind) or not app.has_store(v_r.business_id, v_r.store_id) then
    perform app.fail('not_found', 'Record not found.');
  end if;
  if v_r.kind <> 'purchase-order' then
    perform app.fail('invalid', 'Only purchase orders can be received.');
  end if;
  if v_r.status = 'received' then
    perform app.fail('invalid', 'This order has already been received.');
  end if;
  if v_r.status = 'cancelled' then
    perform app.fail('invalid', 'This order was cancelled.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  perform app.set_movement('purchase', 'purchase-order', v_r.id, 'Received ' || v_r.number);
  for l in
    select tl.product_id, tl.variant_id, sum(tl.quantity)::int as quantity
    from public.tool_record_lines tl
    join public.products p on p.id = tl.product_id and p.store_id = v_r.store_id and p.type = 'product'
    where tl.record_id = v_r.id
    group by tl.product_id, tl.variant_id
    order by tl.product_id, tl.variant_id nulls first
  loop
    perform app.change_stock(v_r.business_id, l.product_id, l.variant_id, l.quantity);
  end loop;
  perform app.set_movement(null, null, null, null);
  update public.tool_records r set status = 'received', completed_at = now() where r.id = v_r.id;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_r.business_id, 'UPDATE', 'Purchase Order', v_r.id,
    'Marked purchase order ' || v_r.number || ' as received');
  return app.tool_record_json(v_r.id);
end;
$$;

-- Completes a transfer: takes each line out of the sending store and adds it
-- to the matching item in the receiving store, creating that item (and
-- variant) when it is new there. All or nothing.
create or replace function public.complete_stock_transfer(p_record_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_r public.tool_records;
  l record;
  v_src public.products;
  v_src_variant public.product_variants;
  v_target_id uuid;
  v_target_variant_id uuid;
  v_lines int := 0;
begin
  perform app.require_user();
  select * into v_r from public.tool_records r where r.id = p_record_id for update;
  if not found or not app.can_tool(v_r.business_id, v_r.kind) or not app.has_store(v_r.business_id, v_r.store_id) then
    perform app.fail('not_found', 'Record not found.');
  end if;
  if v_r.kind <> 'stock-transfer' or v_r.dest_store_id is null then
    perform app.fail('invalid', 'This is not a stock transfer.');
  end if;
  if v_r.status <> 'pending' then
    perform app.fail('invalid', 'This transfer is already closed.');
  end if;
  if exists (select 1 from public.stores s where s.id = v_r.dest_store_id and s.archived) then
    perform app.fail('invalid', 'The receiving store is archived.');
  end if;
  if exists (select 1 from public.tool_record_lines tl where tl.record_id = v_r.id and tl.product_id is null) then
    perform app.fail('not_found', 'A line on this transfer is no longer in your inventory.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  for l in
    select tl.product_id, tl.variant_id, min(tl.name) as name, sum(tl.quantity)::int as quantity
    from public.tool_record_lines tl
    where tl.record_id = v_r.id
    group by tl.product_id, tl.variant_id
    order by tl.product_id, tl.variant_id nulls first
  loop
    v_lines := v_lines + 1;
    select * into v_src from public.products p
    where p.id = l.product_id and p.business_id = v_r.business_id and p.store_id = v_r.store_id;
    if not found then
      perform app.fail('not_found', l.name || ' is no longer in this store''s inventory.');
    end if;
    v_src_variant := null;
    if l.variant_id is not null then
      select * into v_src_variant from public.product_variants v where v.id = l.variant_id and v.product_id = v_src.id;
    end if;

    -- Out of the sending store (fails with a clear message when short).
    perform app.set_movement('transfer_out', 'stock-transfer', v_r.id, v_r.number);
    begin
      perform app.change_stock(v_r.business_id, v_src.id, l.variant_id, -l.quantity);
    exception when raise_exception then
      if sqlerrm like 'Only %' then
        perform app.fail('insufficient_stock', 'Not enough ' || l.name || ' in stock to send ' || l.quantity || '.');
      end if;
      raise;
    end;

    -- Into the receiving store.
    select p.id into v_target_id from public.products p
    where p.business_id = v_r.business_id and p.store_id = v_r.dest_store_id
      and lower(p.name) = lower(v_src.name) and p.status <> 'archived' and p.type = 'product'
    order by p.created_at limit 1
    for update;
    if not found then
      insert into public.products (business_id, store_id, name, type, sku, category, description, image_path,
                                   cost_price, selling_price, quantity, reorder_level, status)
      values (v_r.business_id, v_r.dest_store_id, v_src.name, v_src.type, v_src.sku, v_src.category, v_src.description,
              v_src.image_path, v_src.cost_price, v_src.selling_price, 0, v_src.reorder_level, v_src.status)
      returning id into v_target_id;
      insert into public.product_variants (business_id, product_id, name, options, sku, stock, cost_price, selling_price, position)
      select v.business_id, v_target_id, v.name, v.options, v.sku, 0, v.cost_price, v.selling_price, v.position
      from public.product_variants v where v.product_id = v_src.id;
    end if;

    perform app.set_movement('transfer_in', 'stock-transfer', v_r.id, v_r.number);
    if v_src_variant.id is not null then
      select v.id into v_target_variant_id from public.product_variants v
      where v.product_id = v_target_id and v.name = v_src_variant.name;
      if not found then
        insert into public.product_variants (business_id, product_id, name, options, sku, stock, cost_price, selling_price, position)
        values (v_r.business_id, v_target_id, v_src_variant.name, v_src_variant.options, v_src_variant.sku, 0,
                v_src_variant.cost_price, v_src_variant.selling_price, v_src_variant.position)
        returning id into v_target_variant_id;
      end if;
      update public.product_variants v set stock = v.stock + l.quantity where v.id = v_target_variant_id;
    else
      if exists (select 1 from public.product_variants v where v.product_id = v_target_id) then
        perform app.fail('invalid', v_src.name || ' has variants in the receiving store. Add variants here before sending it.');
      end if;
      update public.products p set quantity = p.quantity + l.quantity where p.id = v_target_id;
    end if;
  end loop;
  perform app.set_movement(null, null, null, null);

  if v_lines = 0 then
    perform app.fail('invalid', 'Add at least one line.');
  end if;
  update public.tool_records r set status = 'completed', completed_at = now() where r.id = v_r.id;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_r.business_id, 'UPDATE', 'Stock Transfer', v_r.id,
    'Completed transfer ' || v_r.number || ' to ' || v_r.party_name, jsonb_build_object('lines', v_lines));
  return app.tool_record_json(v_r.id);
end;
$$;
