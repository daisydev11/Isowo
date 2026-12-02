-- 0007_sales.sql
-- Pricing, completing a sale, later payments, voids and returns, register shifts.
--
-- The client sends product ids and quantities. Prices, costs, discount, tax,
-- totals and payment status are all worked out here from the catalogue. Any
-- price the client sends is ignored.

-- Internal. Prices a cart and (optionally) locks the stock rows it touches.
-- Rows are always locked in the same order (product id, then variant id), so
-- two sales with overlapping carts queue behind each other and never deadlock.
create or replace function app.price_cart(
  p_business_id  uuid,
  p_store_id     uuid,
  p_items        jsonb,
  p_discount     jsonb,
  p_promotion_id uuid,
  p_lock         boolean)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  r record;
  v_p public.products;
  v_v public.product_variants;
  v_has_variants boolean;
  v_price numeric(14,2);
  v_cost numeric(14,2);
  v_available int;
  v_line_total numeric(14,2);
  v_lines jsonb := '[]'::jsonb;
  v_subtotal numeric(14,2) := 0;
  v_cost_total numeric(14,2) := 0;
  v_manual numeric(14,2) := 0;
  v_promo numeric(14,2) := 0;
  v_promo_id uuid;
  v_promotion public.promotions;
  v_discount_type text;
  v_discount_value numeric;
  v_discount_amount numeric(14,2);
  v_taxable numeric(14,2);
  v_added numeric(14,2) := 0;
  v_tax_amount numeric(14,2) := 0;
  v_tax_lines jsonb := '[]'::jsonb;
  v_amount numeric(14,2);
  t record;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    perform app.fail('invalid', 'Add at least one item to the cart.');
  end if;
  if jsonb_array_length(p_items) > 200 then
    perform app.fail('invalid', 'That cart has too many lines. Split it into two sales.');
  end if;

  -- Lines for the same item are merged, then handled in lock order.
  for r in
    select x.product_id, x.variant_id, sum(x.quantity) as quantity, min(x.ord) as ord
    from (
      select coalesce(e ->> 'product_id', e ->> 'productId')::uuid as product_id,
             nullif(coalesce(e ->> 'variant_id', e ->> 'variantId'), '')::uuid as variant_id,
             (e ->> 'quantity')::numeric as quantity,
             ord
      from jsonb_array_elements(p_items) with ordinality as a(e, ord)
    ) x
    group by x.product_id, x.variant_id
    order by x.product_id, x.variant_id nulls first
  loop
    if r.product_id is null then
      perform app.fail('invalid', 'An item in the cart is missing its id.');
    end if;
    if r.quantity is null or r.quantity <> trunc(r.quantity) or r.quantity < 1 or r.quantity > 1000000 then
      perform app.fail('invalid', 'Quantities must be whole numbers above zero.');
    end if;

    if p_lock then
      select * into v_p from public.products p
      where p.id = r.product_id and p.business_id = p_business_id and p.store_id = p_store_id
      for update;
    else
      select * into v_p from public.products p
      where p.id = r.product_id and p.business_id = p_business_id and p.store_id = p_store_id;
    end if;
    if not found then
      perform app.fail('not_found', 'An item in the cart no longer exists.');
    end if;
    if v_p.status <> 'active' then
      perform app.fail('invalid', v_p.name || ' is not on sale right now.');
    end if;

    v_v := null;
    v_has_variants := v_p.type = 'product'
      and exists (select 1 from public.product_variants v where v.product_id = v_p.id);
    if v_has_variants then
      if r.variant_id is null then
        perform app.fail('invalid', 'Choose an option for ' || v_p.name || '.');
      end if;
      if p_lock then
        select * into v_v from public.product_variants v
        where v.id = r.variant_id and v.product_id = v_p.id for update;
      else
        select * into v_v from public.product_variants v
        where v.id = r.variant_id and v.product_id = v_p.id;
      end if;
      if not found then
        perform app.fail('not_found', 'An option for ' || v_p.name || ' no longer exists.');
      end if;
    elsif r.variant_id is not null then
      perform app.fail('invalid', v_p.name || ' has no options to choose from.');
    end if;

    v_price := coalesce(v_v.selling_price, v_p.selling_price);
    v_cost := coalesce(v_v.cost_price, v_p.cost_price);
    v_available := case when v_p.type = 'service' then null
                        when v_has_variants then v_v.stock else v_p.quantity end;
    v_line_total := round(v_price * r.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_cost_total := v_cost_total + round(v_cost * r.quantity, 2);

    v_lines := v_lines || jsonb_build_object(
      'ord', r.ord, 'product_id', v_p.id, 'variant_id', v_v.id, 'name', v_p.name, 'variant_name', v_v.name,
      'type', v_p.type, 'quantity', r.quantity::int, 'unit_price', v_price, 'unit_cost', v_cost,
      'line_total', v_line_total, 'available', v_available);
  end loop;

  -- Manual discount.
  if p_discount is not null and jsonb_typeof(p_discount) = 'object' then
    v_discount_type := p_discount ->> 'type';
    v_discount_value := (p_discount ->> 'value')::numeric;
    if v_discount_type is not null and v_discount_type not in ('amount', 'percent') then
      perform app.fail('invalid', 'A discount is an amount or a percentage.');
    end if;
    if v_discount_value is null or v_discount_value <= 0 or v_discount_type is null then
      v_discount_type := null;
      v_discount_value := null;
    else
      v_manual := case when v_discount_type = 'percent'
                       then round(v_subtotal * least(v_discount_value, 100) / 100, 2)
                       else round(v_discount_value, 2) end;
      v_manual := least(v_manual, v_subtotal);
    end if;
  end if;

  -- Promotion: applied only while it is live.
  if p_promotion_id is not null then
    select * into v_promotion from public.promotions p
    where p.id = p_promotion_id and p.business_id = p_business_id;
    if not found then
      perform app.fail('not_found', 'That promotion no longer exists.');
    end if;
    if v_promotion.active and not v_promotion.archived
       and (v_promotion.starts_at is null or v_promotion.starts_at <= now())
       and (v_promotion.ends_at is null or v_promotion.ends_at >= now()) then
      v_promo_id := v_promotion.id;
      v_promo := case when v_promotion.type = 'percent'
                      then round(v_subtotal * least(v_promotion.value, 100) / 100, 2)
                      else round(v_promotion.value, 2) end;
      v_promo := least(v_promo, v_subtotal);
    end if;
  end if;

  v_discount_amount := least(v_subtotal, v_manual + v_promo);
  v_promo := least(v_promo, v_discount_amount);
  v_taxable := v_subtotal - v_discount_amount;

  -- Tax: the store's live rates. Inclusive tax is already inside the price;
  -- exclusive tax is added on top.
  for t in
    select tr.id, tr.name, tr.rate, tr.inclusive
    from public.tax_rates tr
    where tr.business_id = p_business_id and tr.store_id = p_store_id and tr.active and not tr.archived
    order by tr.created_at, tr.id
  loop
    v_amount := case when t.inclusive then round(v_taxable - v_taxable / (1 + t.rate / 100), 2)
                     else round(v_taxable * t.rate / 100, 2) end;
    if not t.inclusive then
      v_added := v_added + v_amount;
    end if;
    v_tax_amount := v_tax_amount + v_amount;
    v_tax_lines := v_tax_lines || jsonb_build_object(
      'tax_rate_id', t.id, 'name', t.name, 'rate', t.rate, 'inclusive', t.inclusive, 'amount', v_amount);
  end loop;

  return jsonb_build_object(
    'lines', (select coalesce(jsonb_agg(l - 'ord' order by (l ->> 'ord')::int), '[]'::jsonb)
              from jsonb_array_elements(v_lines) l),
    'subtotal', v_subtotal,
    'discount_type', v_discount_type,
    'discount_value', v_discount_value,
    'discount_amount', v_discount_amount,
    'promotion_id', v_promo_id,
    'promotion_amount', v_promo,
    'tax_lines', v_tax_lines,
    'tax_amount', v_tax_amount,
    'total', v_taxable + v_added,
    'cost_total', v_cost_total);
end;
$$;

-- Internal. A sale with its items, payments and tax lines, as one JSON object.
create or replace function app.sale_json(p_sale_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select to_jsonb(s)
    || jsonb_build_object(
      'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.position)
                         from public.sale_items i where i.sale_id = s.id), '[]'::jsonb),
      'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.paid_at, p.created_at)
                            from public.sale_payments p where p.sale_id = s.id), '[]'::jsonb),
      'tax_lines', coalesce((select jsonb_agg(to_jsonb(t) order by t.name)
                             from public.sale_tax_lines t where t.sale_id = s.id), '[]'::jsonb))
  from public.sales s
  where s.id = p_sale_id;
$$;

-- What the cart will cost. Changes nothing. Runs with the caller's own
-- rights, so Row Level Security decides which items they can price.
create or replace function public.preview_sale_totals(
  p_business_id  uuid,
  p_store_id     uuid,
  p_items        jsonb,
  p_discount     jsonb default null,
  p_promotion_id uuid default null)
returns jsonb
language plpgsql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  perform app.require_can(p_business_id, 'new-sale');
  perform app.require_store(p_business_id, p_store_id);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('lines', '[]'::jsonb, 'subtotal', 0, 'discount_amount', 0, 'promotion_amount', 0,
                              'tax_lines', '[]'::jsonb, 'tax_amount', 0, 'total', 0, 'cost_total', 0);
  end if;
  return app.price_cart(p_business_id, p_store_id, p_items, p_discount, p_promotion_id, false);
end;
$$;

create or replace function public.complete_sale(
  p_business_id    uuid,
  p_store_id       uuid,
  p_items          jsonb,
  p_payment_method text,
  p_amount_paid    numeric default 0,
  p_customer_id    uuid default null,
  p_discount       jsonb default null,
  p_promotion_id   uuid default null,
  p_note           text default null,
  p_client_ref     uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_staff public.staff_members;
  v_customer public.customers;
  v_cart jsonb;
  v_line jsonb;
  v_total numeric(14,2);
  v_paid numeric(14,2);
  v_seq bigint;
  v_sale_id uuid;
  v_existing uuid;
  v_receipt text;
  v_methods text[];
  v_pos int := 0;
begin
  -- 1. Who is asking, and may they sell in this store?
  perform app.require_can(p_business_id, 'new-sale');
  perform app.require_store(p_business_id, p_store_id);
  if exists (select 1 from public.stores s where s.id = p_store_id and s.archived) then
    perform app.fail('invalid', 'That store is archived.');
  end if;
  v_staff := app.my_staff(p_business_id);

  -- 2. A retried request with the same client_ref returns the first sale.
  if p_client_ref is not null then
    select s.id into v_existing from public.sales s
    where s.business_id = p_business_id and s.client_ref = p_client_ref;
    if found then
      return app.sale_json(v_existing);
    end if;
  end if;

  if p_payment_method is null or p_payment_method not in ('cash', 'transfer', 'card', 'pos', 'credit') then
    perform app.fail('invalid', 'Choose how the customer is paying.');
  end if;
  select ss.accepted_methods into v_methods from public.store_settings ss where ss.store_id = p_store_id;
  if v_methods is not null and not (p_payment_method = any (v_methods)) then
    perform app.fail('invalid', 'This store does not accept that payment method.');
  end if;

  -- 3. Customer: the Walk-in Customer unless one is named.
  if p_customer_id is null then
    select * into v_customer from public.customers c where c.business_id = p_business_id and c.is_walk_in;
  else
    select * into v_customer from public.customers c where c.business_id = p_business_id and c.id = p_customer_id;
  end if;
  if not found or v_customer.archived then
    perform app.fail('invalid', 'Choose a customer for this sale.');
  end if;

  -- 4. Price the cart from the catalogue and lock the stock rows.
  v_cart := app.price_cart(p_business_id, p_store_id, p_items, p_discount, p_promotion_id, true);
  v_total := (v_cart ->> 'total')::numeric;

  -- 5. Stock check, under the locks taken above.
  for v_line in select * from jsonb_array_elements(v_cart -> 'lines') loop
    if v_line ->> 'type' = 'product' and (v_line ->> 'quantity')::int > (v_line ->> 'available')::int then
      perform app.fail('insufficient_stock',
        'Only ' || (v_line ->> 'available') || ' left of ' || (v_line ->> 'name')
        || coalesce(' (' || (v_line ->> 'variant_name') || ')', '') || '.');
    end if;
  end loop;

  -- 6. Payment.
  if p_amount_paid is not null and p_amount_paid < 0 then
    perform app.fail('invalid', 'The amount paid cannot be below zero.');
  end if;
  v_paid := case when p_payment_method = 'credit' then 0
                 else round(least(greatest(coalesce(p_amount_paid, 0), 0), v_total), 2) end;
  if v_customer.is_walk_in and v_paid < v_total then
    perform app.fail('invalid', 'Save the customer first to sell on credit or take part payment.');
  end if;

  -- 7. Receipt number: sequential per business, taken under a row lock.
  v_seq := app.next_counter(p_business_id, 'receipt');
  v_receipt := 'RCP-' || lpad(v_seq::text, 6, '0');

  perform set_config('app.skip_activity', 'on', true);

  insert into public.sales (
    business_id, store_id, receipt_seq, receipt_no, customer_id, customer_name, subtotal,
    discount_type, discount_value, discount_amount, promotion_id, promotion_amount, tax_amount, total, cost_total,
    amount_paid, balance, payment_status, status, billed_by_id, billed_by_staff_id, billed_by_name, note, client_ref)
  values (
    p_business_id, p_store_id, v_seq, v_receipt, v_customer.id, v_customer.name, (v_cart ->> 'subtotal')::numeric,
    v_cart ->> 'discount_type', (v_cart ->> 'discount_value')::numeric, (v_cart ->> 'discount_amount')::numeric,
    (v_cart ->> 'promotion_id')::uuid, (v_cart ->> 'promotion_amount')::numeric, (v_cart ->> 'tax_amount')::numeric,
    v_total, (v_cart ->> 'cost_total')::numeric, v_paid, v_total - v_paid,
    case when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'unpaid' end,
    'completed', v_uid, v_staff.id, v_staff.full_name, nullif(btrim(left(coalesce(p_note, ''), 1000)), ''), p_client_ref)
  returning id into v_sale_id;

  -- 8. Items, and stock out. The stock trigger writes the movement rows.
  perform app.set_movement('sale', 'sale', v_sale_id, v_receipt);
  for v_line in select * from jsonb_array_elements(v_cart -> 'lines') loop
    v_pos := v_pos + 1;
    insert into public.sale_items (business_id, sale_id, product_id, variant_id, name, variant_name, type,
                                   quantity, unit_price, unit_cost, line_total, position)
    values (p_business_id, v_sale_id, (v_line ->> 'product_id')::uuid, (v_line ->> 'variant_id')::uuid,
            v_line ->> 'name', v_line ->> 'variant_name', v_line ->> 'type', (v_line ->> 'quantity')::int,
            (v_line ->> 'unit_price')::numeric, (v_line ->> 'unit_cost')::numeric,
            (v_line ->> 'line_total')::numeric, v_pos);
    if v_line ->> 'type' = 'product' then
      if v_line ->> 'variant_id' is not null then
        update public.product_variants v set stock = v.stock - (v_line ->> 'quantity')::int
        where v.id = (v_line ->> 'variant_id')::uuid;
      else
        update public.products p set quantity = p.quantity - (v_line ->> 'quantity')::int
        where p.id = (v_line ->> 'product_id')::uuid;
      end if;
    end if;
  end loop;
  perform app.set_movement(null, null, null, null);

  insert into public.sale_tax_lines (business_id, sale_id, tax_rate_id, name, rate, inclusive, amount)
  select p_business_id, v_sale_id, (t ->> 'tax_rate_id')::uuid, t ->> 'name', (t ->> 'rate')::numeric,
         (t ->> 'inclusive')::boolean, (t ->> 'amount')::numeric
  from jsonb_array_elements(v_cart -> 'tax_lines') t;

  if v_paid > 0 then
    insert into public.sale_payments (business_id, sale_id, store_id, method, amount, received_by)
    values (p_business_id, v_sale_id, p_store_id, p_payment_method, v_paid, v_uid);
  end if;

  perform set_config('app.skip_activity', 'off', true);
  perform app.log_activity(p_business_id, 'SALE', 'Sale', v_sale_id,
    'Sale ' || v_receipt || ' to ' || v_customer.name || ' for NGN ' || to_char(v_total, 'FM999G999G999G990D00'),
    jsonb_build_object('receiptNo', v_receipt, 'total', v_total, 'items', v_pos,
                       'paymentStatus', case when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'unpaid' end));

  return app.sale_json(v_sale_id);
end;
$$;

-- A later payment against a sale that still has a balance.
create or replace function public.record_sale_payment(
  p_sale_id   uuid,
  p_method    text,
  p_amount    numeric,
  p_reference text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_sale public.sales;
  v_amount numeric(14,2);
begin
  select * into v_sale from public.sales s where s.id = p_sale_id for update;
  -- Same answer whether the sale is missing or belongs to someone else.
  if not found or not app.can_any(v_sale.business_id, 'transactions', 'new-sale')
     or not app.has_store(v_sale.business_id, v_sale.store_id) then
    perform app.fail('not_found', 'Sale not found.');
  end if;
  if not app.can(v_sale.business_id, 'transactions') and v_sale.billed_by_id is distinct from v_uid then
    perform app.fail('not_found', 'Sale not found.');
  end if;
  if v_sale.status <> 'completed' then
    perform app.fail('invalid', 'This sale is no longer open.');
  end if;
  if p_method is null or p_method not in ('cash', 'transfer', 'card', 'pos') then
    perform app.fail('invalid', 'Choose how the customer is paying.');
  end if;
  v_amount := round(least(greatest(coalesce(p_amount, 0), 0), v_sale.balance), 2);
  if v_amount <= 0 then
    perform app.fail('invalid', 'Enter an amount above zero.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  insert into public.sale_payments (business_id, sale_id, store_id, method, amount, reference, received_by)
  values (v_sale.business_id, v_sale.id, v_sale.store_id, p_method, v_amount,
          nullif(btrim(left(coalesce(p_reference, ''), 120)), ''), v_uid);
  update public.sales s
     set amount_paid = s.amount_paid + v_amount,
         balance = s.total - (s.amount_paid + v_amount),
         payment_status = case when s.amount_paid + v_amount >= s.total then 'paid' else 'partial' end
   where s.id = v_sale.id;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_sale.business_id, 'UPDATE', 'Sale', v_sale.id,
    'Payment of NGN ' || to_char(v_amount, 'FM999G999G999G990D00') || ' on ' || v_sale.receipt_no,
    jsonb_build_object('method', p_method, 'amount', v_amount));
  return app.sale_json(v_sale.id);
end;
$$;

-- Internal. Shared by void_sale and return_sale.
create or replace function app.close_sale(p_sale_id uuid, p_kind text, p_reason text)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_sale public.sales;
  i record;
begin
  select * into v_sale from public.sales s where s.id = p_sale_id for update;
  if not found or not app.can(v_sale.business_id, 'void-sale')
     or not app.has_store(v_sale.business_id, v_sale.store_id) then
    if found and app.is_member(v_sale.business_id) and app.has_store(v_sale.business_id, v_sale.store_id) then
      perform app.fail('forbidden', 'Ask a manager to void or return this sale.');
    end if;
    perform app.fail('not_found', 'Sale not found.');
  end if;
  if v_sale.status <> 'completed' then
    perform app.fail('invalid', 'This sale has already been voided or returned.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  perform app.set_movement(p_kind, 'sale', v_sale.id, v_sale.receipt_no);
  -- Put products back, in the same lock order complete_sale uses.
  for i in
    select si.product_id, si.variant_id, sum(si.quantity)::int as quantity
    from public.sale_items si
    where si.sale_id = v_sale.id and si.type = 'product'
    group by si.product_id, si.variant_id
    order by si.product_id, si.variant_id nulls first
  loop
    perform 1 from public.products p where p.id = i.product_id for update;
    if i.variant_id is not null then
      update public.product_variants v set stock = v.stock + i.quantity where v.id = i.variant_id;
    elsif not exists (select 1 from public.product_variants v where v.product_id = i.product_id) then
      -- (If the variant sold has since been removed there is nowhere to put the unit back.)
      update public.products p set quantity = p.quantity + i.quantity where p.id = i.product_id;
    end if;
  end loop;
  perform app.set_movement(null, null, null, null);

  update public.sales s set status = case when p_kind = 'void' then 'voided' else 'returned' end where s.id = v_sale.id;
  insert into public.sale_returns (business_id, store_id, sale_id, kind, reason, refund_amount, created_by)
  values (v_sale.business_id, v_sale.store_id, v_sale.id, p_kind,
          nullif(btrim(left(coalesce(p_reason, ''), 500)), ''), v_sale.amount_paid, v_uid);
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_sale.business_id, 'UPDATE', 'Sale', v_sale.id,
    case when p_kind = 'void' then 'Voided' else 'Returned' end || ' sale ' || v_sale.receipt_no,
    jsonb_build_object('refundDue', v_sale.amount_paid, 'reason', p_reason));
  return app.sale_json(v_sale.id);
end;
$$;

-- Cancels a sale and puts its products back in stock. Needs the void-sale permission.
create or replace function public.void_sale(p_sale_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  return app.close_sale(p_sale_id, 'void', p_reason);
end;
$$;

-- Marks a sale as fully returned and puts its products back in stock. Needs the void-sale permission.
create or replace function public.return_sale(p_sale_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  return app.close_sale(p_sale_id, 'return', p_reason);
end;
$$;

-- ------------------------------------------------------- register shifts
create or replace function public.open_register_shift(p_business_id uuid, p_store_id uuid, p_opening_cash numeric)
returns public.register_shifts
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_staff public.staff_members;
  v_shift public.register_shifts;
begin
  perform app.require_can(p_business_id, 'transactions', 'new-sale');
  perform app.require_store(p_business_id, p_store_id);
  if p_opening_cash is null or p_opening_cash < 0 then
    perform app.fail('invalid', 'Enter the cash in the drawer.');
  end if;
  v_staff := app.my_staff(p_business_id);
  perform set_config('app.skip_activity', 'on', true);
  begin
    insert into public.register_shifts (business_id, store_id, opened_by, opened_by_name, opening_cash)
    values (p_business_id, p_store_id, v_uid, v_staff.full_name, round(p_opening_cash, 2))
    returning * into v_shift;
  exception when unique_violation then
    perform app.fail('conflict', 'A shift is already open in this store. Close it first.');
  end;
  perform set_config('app.skip_activity', 'off', true);
  perform app.log_activity(p_business_id, 'CASH_REGISTER_OPEN', 'Cash Register', v_shift.id,
    'Opened the register', jsonb_build_object('openingCash', v_shift.opening_cash));
  return v_shift;
end;
$$;

-- Closes the open shift. Expected cash is worked out here: the float plus
-- cash taken since the shift opened on sales that still stand.
create or replace function public.close_register_shift(p_shift_id uuid, p_closing_cash numeric, p_note text default null)
returns public.register_shifts
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_shift public.register_shifts;
  v_staff public.staff_members;
  v_cash numeric(14,2);
begin
  select * into v_shift from public.register_shifts r where r.id = p_shift_id for update;
  if not found or not app.can_any(v_shift.business_id, 'transactions', 'new-sale')
     or not app.has_store(v_shift.business_id, v_shift.store_id) then
    perform app.fail('not_found', 'Shift not found.');
  end if;
  if v_shift.closed_at is not null then
    perform app.fail('invalid', 'This shift is already closed.');
  end if;
  if v_shift.opened_by is distinct from v_uid and not app.can(v_shift.business_id, 'transactions') then
    perform app.fail('forbidden', 'Only the person who opened this shift or a manager can close it.');
  end if;
  if p_closing_cash is null or p_closing_cash < 0 then
    perform app.fail('invalid', 'Enter the cash counted in the drawer.');
  end if;
  v_staff := app.my_staff(v_shift.business_id);

  select coalesce(sum(p.amount), 0) into v_cash
  from public.sale_payments p
  join public.sales s on s.id = p.sale_id
  where p.business_id = v_shift.business_id and p.store_id = v_shift.store_id
    and p.method = 'cash' and p.paid_at >= v_shift.opened_at and s.status = 'completed';

  perform set_config('app.skip_activity', 'on', true);
  update public.register_shifts r
     set closed_by = v_uid, closed_by_name = v_staff.full_name, closed_at = now(),
         closing_cash = round(p_closing_cash, 2),
         expected_cash = r.opening_cash + v_cash,
         variance = round(p_closing_cash, 2) - (r.opening_cash + v_cash),
         note = nullif(btrim(left(coalesce(p_note, ''), 500)), '')
   where r.id = v_shift.id
  returning * into v_shift;
  perform set_config('app.skip_activity', 'off', true);
  perform app.log_activity(v_shift.business_id, 'CASH_REGISTER_CLOSE', 'Cash Register', v_shift.id,
    'Closed the register',
    jsonb_build_object('closingCash', v_shift.closing_cash, 'expectedCash', v_shift.expected_cash, 'variance', v_shift.variance));
  return v_shift;
end;
$$;
