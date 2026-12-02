-- 0004_triggers.sql
-- updated_at, generated codes, business rules that must hold whatever the
-- client sends, the stock audit trail and the Activity Log.

-- ------------------------------------------------------------ updated_at
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'businesses', 'stores', 'custom_roles', 'role_permissions', 'staff_members', 'customers',
    'partners', 'product_categories', 'products', 'product_variants', 'promotions', 'tax_rates', 'sales',
    'sale_drafts', 'expense_categories', 'expenses', 'payslips', 'attendance_records', 'business_settings',
    'store_settings', 'bank_accounts', 'capital_assets', 'tool_records', 'subscriptions', 'referrals']
  loop
    execute format('drop trigger if exists trg_touch_updated_at on public.%I', t);
    execute format('create trigger trg_touch_updated_at before update on public.%I
                    for each row execute function app.touch_updated_at()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------- profile on sign-up
-- Creates the profile row when Supabase Auth creates the user. Name and phone
-- come from the metadata passed to supabase.auth.signUp({ options: { data } }).
create or replace function app.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email, dial_code, phone)
  values (new.id,
          left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
          lower(new.email),
          left(new.raw_user_meta_data ->> 'dial_code', 8),
          left(new.raw_user_meta_data ->> 'phone', 20))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_isowo_new_user on auth.users;
create trigger trg_isowo_new_user
  after insert on auth.users
  for each row execute function app.handle_new_user();

-- --------------------------------------------------------------- business
create or replace function app.guard_business()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if app.is_client_call() then
    if new.owner_id is distinct from old.owner_id then
      perform app.fail('forbidden', 'The owner of a business cannot be changed here.');
    end if;
    if new.referred_by_code is distinct from old.referred_by_code
       or new.currency is distinct from old.currency or new.id <> old.id then
      perform app.fail('forbidden', 'That field cannot be changed.');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_business on public.businesses;
create trigger trg_guard_business before update on public.businesses
  for each row execute function app.guard_business();

-- ----------------------------------------------------------------- stores
create or replace function app.prepare_store()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_base text;
  v_code text;
  v_n int := 1;
begin
  if tg_op = 'INSERT' then
    new.name := btrim(new.name);
    v_base := upper(left(regexp_replace(coalesce(nullif(new.code, ''), new.name), '[^A-Za-z0-9]', '', 'g'), 4));
    if v_base = '' then v_base := 'STOR'; end if;
    v_code := v_base;
    while exists (select 1 from public.stores s where s.business_id = new.business_id and s.code = v_code) loop
      v_n := v_n + 1;
      v_code := v_base || v_n::text;
    end loop;
    new.code := v_code;
    return new;
  end if;

  if new.business_id <> old.business_id then
    perform app.fail('forbidden', 'A store cannot move to another business.');
  end if;
  if new.archived and not old.archived then
    if not exists (select 1 from public.stores s
                   where s.business_id = new.business_id and s.id <> new.id and not s.archived) then
      perform app.fail('invalid', 'A business needs at least one open store.');
    end if;
    new.archived_at := now();
  elsif not new.archived then
    new.archived_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prepare_store on public.stores;
create trigger trg_prepare_store before insert or update on public.stores
  for each row execute function app.prepare_store();

-- Every store gets its settings row the moment it exists.
create or replace function app.after_store_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  insert into public.store_settings (store_id, business_id) values (new.id, new.business_id)
  on conflict (store_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_after_store_insert on public.stores;
create trigger trg_after_store_insert after insert on public.stores
  for each row execute function app.after_store_insert();

-- ------------------------------------------------------------------ staff
-- Rules:
--  * There is exactly one owner. Nobody can add a second, change the owner's
--    role or status, or remove the owner.
--  * Only the owner hands out the manager role, custom roles, per-person
--    permission lists and all-store access.
--  * Someone who is not the owner cannot edit their own staff row or a manager's.
--  * user_id is only ever set by accept_staff_invites().
create or replace function app.guard_staff()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  -- SECURITY INVOKER on purpose: current_user tells a direct API write
  -- (authenticated) from a write made inside one of our own functions.
  v_client boolean := app.is_client_call();
  v_owner boolean;
begin
  if tg_op = 'DELETE' then
    if old.role = 'owner' and exists (select 1 from public.businesses b where b.id = old.business_id) then
      perform app.fail('forbidden', 'The owner cannot be removed.');
    end if;
    if v_client and not app.is_owner(old.business_id) then
      if old.role = 'manager' or old.user_id = auth.uid() then
        perform app.fail('forbidden', 'Only the owner can remove that person.');
      end if;
    end if;
    return old;
  end if;

  new.email := lower(btrim(new.email));
  new.full_name := btrim(new.full_name);
  v_owner := app.is_owner(new.business_id);

  if tg_op = 'INSERT' then
    if v_client then
      if new.role = 'owner' then
        perform app.fail('forbidden', 'A business has one owner.');
      end if;
      new.user_id := null;
      new.staff_code := null;
      if new.account_status = 'active' then
        -- Nobody is active until they have accepted the invite with their own login.
        new.account_status := 'invite_pending';
      end if;
      if not v_owner and (new.role = 'manager' or new.custom_role_id is not null
                          or new.permissions is not null or new.all_stores) then
        perform app.fail('forbidden', 'Only the owner can give that level of access.');
      end if;
    end if;
    return new;
  end if;

  -- UPDATE
  if new.business_id <> old.business_id or new.id <> old.id then
    perform app.fail('forbidden', 'A staff record cannot move to another business.');
  end if;
  if old.role = 'owner' then
    if new.role <> 'owner' then
      perform app.fail('forbidden', 'The owner''s role cannot be changed.');
    end if;
    if new.account_status <> 'active' then
      perform app.fail('forbidden', 'The owner cannot be deactivated.');
    end if;
    if new.user_id is distinct from old.user_id then
      perform app.fail('forbidden', 'The owner cannot be replaced here.');
    end if;
  elsif new.role = 'owner' then
    perform app.fail('forbidden', 'A business has one owner.');
  end if;

  if v_client then
    if new.user_id is distinct from old.user_id then
      perform app.fail('forbidden', 'A login is linked when the person accepts their invite.');
    end if;
    if new.staff_code <> old.staff_code then
      perform app.fail('forbidden', 'Staff IDs are assigned automatically.');
    end if;
    if old.user_id is null and new.account_status = 'active' and old.account_status <> 'active' then
      perform app.fail('invalid', 'This person has not accepted their invite yet.');
    end if;
    if not v_owner then
      if old.user_id = auth.uid() then
        perform app.fail('forbidden', 'You cannot edit your own staff record.');
      end if;
      if old.role = 'manager' or new.role = 'manager'
         or new.custom_role_id is distinct from old.custom_role_id
         or new.permissions is distinct from old.permissions
         or new.all_stores is distinct from old.all_stores then
        perform app.fail('forbidden', 'Only the owner can change that level of access.');
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_10_guard_staff on public.staff_members;
create trigger trg_10_guard_staff before insert or update or delete on public.staff_members
  for each row execute function app.guard_staff();

create or replace function app.assign_staff_code()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_code text;
begin
  if new.staff_code is null or new.staff_code = '' then
    select s.code into v_code from public.stores s where s.id = new.store_id and s.business_id = new.business_id;
    new.staff_code := coalesce(v_code, 'MAIN') || '-' ||
      lpad(app.next_counter(new.business_id, 'staff:' || new.store_id::text)::text, 3, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_20_assign_staff_code on public.staff_members;
create trigger trg_20_assign_staff_code before insert on public.staff_members
  for each row execute function app.assign_staff_code();

-- The owner's permission row is fixed.
create or replace function app.guard_role_permissions()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if old.role = 'owner' and exists (select 1 from public.businesses b where b.id = old.business_id) then
      perform app.fail('forbidden', 'The owner role is locked.');
    end if;
    return old;
  end if;
  if new.role = 'owner' then
    new.allowed := array['*'];
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_role_permissions on public.role_permissions;
create trigger trg_guard_role_permissions before insert or update or delete on public.role_permissions
  for each row execute function app.guard_role_permissions();

-- -------------------------------------------------------------- customers
create or replace function app.guard_customer()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_walk_in and exists (select 1 from public.businesses b where b.id = old.business_id) then
      perform app.fail('forbidden', 'The Walk-in Customer is built in and cannot be deleted.');
    end if;
    return old;
  end if;

  new.name := btrim(new.name);
  if tg_op = 'INSERT' then
    if app.is_client_call() then
      new.is_walk_in := false;
      new.code := null;
    end if;
    return new;
  end if;

  if new.business_id <> old.business_id or new.code <> old.code or new.is_walk_in <> old.is_walk_in then
    perform app.fail('forbidden', 'That field cannot be changed.');
  end if;
  if old.is_walk_in then
    if new.name <> old.name then
      perform app.fail('forbidden', 'The Walk-in Customer cannot be renamed.');
    end if;
    if new.archived then
      perform app.fail('forbidden', 'The Walk-in Customer is built in and stays active.');
    end if;
  end if;
  if new.archived and not old.archived then
    new.archived_at := now();
  elsif not new.archived then
    new.archived_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_10_guard_customer on public.customers;
create trigger trg_10_guard_customer before insert or update or delete on public.customers
  for each row execute function app.guard_customer();

create or replace function app.assign_customer_code()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if new.code is null or new.code = '' then
    new.code := 'CUS-' || lpad(app.next_counter(new.business_id, 'customer')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_20_assign_customer_code on public.customers;
create trigger trg_20_assign_customer_code before insert on public.customers
  for each row execute function app.assign_customer_code();

-- ------------------------------------------------- archived_at bookkeeping
create or replace function app.stamp_archived()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.archived and (tg_op = 'INSERT' or not old.archived) then
    new.archived_at := now();
  elsif not new.archived then
    new.archived_at := null;
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['partners', 'promotions', 'tax_rates'] loop
    execute format('drop trigger if exists trg_stamp_archived on public.%I', t);
    execute format('create trigger trg_stamp_archived before insert or update on public.%I
                    for each row execute function app.stamp_archived()', t);
  end loop;
end;
$$;

-- --------------------------------------------------------------- products
create or replace function app.prepare_product()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_category_id uuid;
begin
  new.name := btrim(new.name);
  new.category := nullif(btrim(new.category), '');
  if tg_op = 'UPDATE' then
    if new.business_id <> old.business_id then
      perform app.fail('forbidden', 'An item cannot move to another business.');
    end if;
    if new.store_id <> old.store_id and app.is_client_call() then
      perform app.fail('forbidden', 'Move stock between stores with a stock transfer.');
    end if;
  end if;
  if new.type = 'service' then
    new.quantity := 0;
  end if;

  -- Keep the categories table in step with the category name the app sends.
  if new.category is null then
    new.category_id := null;
  elsif tg_op = 'INSERT' or new.category is distinct from old.category or new.category_id is null then
    select c.id into v_category_id from public.product_categories c
    where c.business_id = new.business_id and lower(c.name) = lower(new.category);
    if v_category_id is null then
      insert into public.product_categories (business_id, name) values (new.business_id, new.category)
      on conflict (business_id, lower(name)) do update set name = public.product_categories.name
      returning id into v_category_id;
    end if;
    new.category_id := v_category_id;
  end if;

  if new.status = 'archived' and (tg_op = 'INSERT' or old.status <> 'archived') then
    new.archived_at := now();
  elsif new.status <> 'archived' then
    new.archived_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prepare_product on public.products;
create trigger trg_prepare_product before insert or update on public.products
  for each row execute function app.prepare_product();

-- A service carries no stock, so it has no variants.
create or replace function app.after_product_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if new.type = 'service' and old.type <> 'service' then
    delete from public.product_variants v where v.product_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_after_product_update on public.products;
create trigger trg_after_product_update after update of type on public.products
  for each row execute function app.after_product_update();

create or replace function app.prepare_variant()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_type text;
begin
  if tg_op = 'UPDATE' and (new.product_id <> old.product_id or new.business_id <> old.business_id) then
    perform app.fail('forbidden', 'A variant cannot move to another item.');
  end if;
  select p.type into v_type from public.products p where p.id = new.product_id and p.business_id = new.business_id;
  if v_type = 'service' then
    perform app.fail('invalid', 'Services do not carry stock or variants.');
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;

drop trigger if exists trg_prepare_variant on public.product_variants;
create trigger trg_prepare_variant before insert or update on public.product_variants
  for each row execute function app.prepare_variant();

-- ----------------------------------------------------- stock audit trail
-- Every change to products.quantity or product_variants.stock writes one
-- stock_movements row, whichever path made the change. The server functions
-- label the movement (sale, void, purchase ...) through transaction-local
-- settings; a change made straight from a client is always 'manual_edit'.
create or replace function app.set_movement(p_type text, p_reference_type text, p_reference_id uuid, p_reason text)
returns void
language plpgsql
set search_path = pg_catalog
as $$
begin
  perform set_config('app.mv_type', coalesce(p_type, ''), true);
  perform set_config('app.mv_ref_type', coalesce(p_reference_type, ''), true);
  perform set_config('app.mv_ref_id', coalesce(p_reference_id::text, ''), true);
  perform set_config('app.mv_reason', coalesce(p_reason, ''), true);
end;
$$;

create or replace function app.log_stock_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_old int;
  v_new int;
  v_product_id uuid;
  v_variant_id uuid;
  v_store_id uuid;
  v_type text;
  v_ref_type text;
  v_ref_id uuid;
  v_reason text;
begin
  if tg_table_name = 'products' then
    v_new := new.quantity;
    v_old := case when tg_op = 'INSERT' then 0 else old.quantity end;
    v_product_id := new.id;
    v_store_id := new.store_id;
  else
    v_new := new.stock;
    v_old := case when tg_op = 'INSERT' then 0 else old.stock end;
    v_product_id := new.product_id;
    v_variant_id := new.id;
    select p.store_id into v_store_id from public.products p where p.id = new.product_id;
  end if;
  if v_new = v_old then
    return new;
  end if;

  v_type := nullif(current_setting('app.mv_type', true), '');
  v_ref_type := nullif(current_setting('app.mv_ref_type', true), '');
  v_ref_id := app.try_uuid(nullif(current_setting('app.mv_ref_id', true), ''));
  v_reason := nullif(current_setting('app.mv_reason', true), '');
  v_type := coalesce(v_type, case when tg_op = 'INSERT' then 'opening' else 'manual_edit' end);

  insert into public.stock_movements (business_id, store_id, product_id, variant_id, movement_type,
                                      quantity_change, quantity_after, reason, reference_type, reference_id, created_by)
  values (new.business_id, v_store_id, v_product_id, v_variant_id, v_type,
          v_new - v_old, v_new, v_reason, v_ref_type, v_ref_id, auth.uid());
  return new;
end;
$$;

drop trigger if exists trg_log_stock_change on public.products;
create trigger trg_log_stock_change after insert or update of quantity on public.products
  for each row execute function app.log_stock_change();

drop trigger if exists trg_log_stock_change on public.product_variants;
create trigger trg_log_stock_change after insert or update of stock on public.product_variants
  for each row execute function app.log_stock_change();

-- ------------------------------------------------------------ tool records
create or replace function app.guard_tool_record()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_client boolean := app.is_client_call();
begin
  new.party_name := btrim(new.party_name);
  if tg_op = 'INSERT' then
    new.number := null;
    new.total := 0;
    new.completed_at := null;
    if v_client and new.status in ('received', 'completed') and new.kind in ('purchase-order', 'stock-transfer') then
      perform app.fail('invalid', 'Stock only moves when the order is received or the transfer is completed.');
    end if;
    return new;
  end if;

  if new.business_id <> old.business_id or new.kind <> old.kind or new.number <> old.number
     or new.store_id <> old.store_id then
    perform app.fail('forbidden', 'That field cannot be changed.');
  end if;
  if v_client then
    new.total := old.total;
    new.completed_at := old.completed_at;
    if old.kind in ('purchase-order', 'stock-transfer') then
      -- These two move stock, so their closing step only happens through
      -- receive_purchase_order() and complete_stock_transfer().
      if old.status in ('received', 'completed') then
        if new.status <> old.status or new.dest_store_id is distinct from old.dest_store_id then
          perform app.fail('invalid', 'This record is closed and its stock has already moved.');
        end if;
      elsif new.status in ('received', 'completed') then
        perform app.fail('invalid', 'Use Receive order or Complete transfer so stock is updated.');
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_10_guard_tool_record on public.tool_records;
create trigger trg_10_guard_tool_record before insert or update on public.tool_records
  for each row execute function app.guard_tool_record();

create or replace function app.assign_tool_number()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  new.number := case new.kind when 'purchase-order' then 'PO' when 'quote' then 'QT'
                              when 'booking' then 'BK' else 'TR' end
    || '-' || lpad(app.next_counter(new.business_id, 'tool:' || new.kind)::text, 4, '0');
  return new;
end;
$$;

drop trigger if exists trg_20_assign_tool_number on public.tool_records;
create trigger trg_20_assign_tool_number before insert on public.tool_records
  for each row execute function app.assign_tool_number();

-- Lines of a received order or a completed transfer are frozen for API clients.
create or replace function app.guard_tool_line()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_record_id uuid := case when tg_op = 'DELETE' then old.record_id else new.record_id end;
begin
  if tg_op = 'UPDATE' and (new.record_id <> old.record_id or new.business_id <> old.business_id) then
    perform app.fail('forbidden', 'A line cannot move to another record.');
  end if;
  if app.is_client_call() and exists (
       select 1 from public.tool_records r
       where r.id = v_record_id and r.kind in ('purchase-order', 'stock-transfer')
         and r.status in ('received', 'completed')) then
    perform app.fail('invalid', 'This record is closed and its lines can no longer change.');
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists trg_10_guard_tool_line on public.tool_record_lines;
create trigger trg_10_guard_tool_line before insert or update or delete on public.tool_record_lines
  for each row execute function app.guard_tool_line();

create or replace function app.sync_tool_record_total()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_record_id uuid := case when tg_op = 'DELETE' then old.record_id else new.record_id end;
begin
  update public.tool_records r
     set total = coalesce((select round(sum(l.quantity * l.unit_price), 2)
                           from public.tool_record_lines l where l.record_id = v_record_id), 0)
   where r.id = v_record_id;
  return null;
end;
$$;

drop trigger if exists trg_sync_tool_record_total on public.tool_record_lines;
create trigger trg_sync_tool_record_total after insert or update or delete on public.tool_record_lines
  for each row execute function app.sync_tool_record_total();

-- ------------------------------------------------------------ activity log
-- Internal flags (movement label, "skip the generic log entry") are
-- transaction-local settings that only our own functions set. This statement
-- trigger wipes them whenever a statement arrives straight from an API client,
-- so a client can never benefit from a flag, however it came to be set.
create or replace function app.reset_internal_flags()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if app.is_client_call() then
    perform set_config('app.skip_activity', 'off', true);
    perform app.set_movement(null, null, null, null);
  end if;
  return null;
end;
$$;

-- Tool records show under their own resource type (Purchase Order, Quote ...).
create or replace function app.tool_resource(p_kind text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select case p_kind when 'purchase-order' then 'Purchase Order' when 'quote' then 'Quote'
                     when 'booking' then 'Booking' else 'Stock Transfer' end;
$$;

-- Generic row logger. Arguments: resource type shown in the Activity Log, the
-- column that names the row, and the column holding the resource id. The
-- server functions that write a richer entry of their own (a sale, a
-- clock-in) switch this off for their own writes.
create or replace function app.log_row_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_resource text := tg_argv[0];
  v_label_col text := tg_argv[1];
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_business_id uuid;
  v_action text;
  v_verb text;
  v_label text;
  v_changed text[];
begin
  if current_setting('app.skip_activity', true) = 'on' then
    return null;
  end if;
  if tg_table_name = 'tool_records' then
    v_resource := app.tool_resource(v_row ->> 'kind');
  end if;

  v_business_id := case when tg_table_name = 'businesses' then (v_row ->> 'id')::uuid
                        else (v_row ->> 'business_id')::uuid end;
  v_label := nullif(v_row ->> v_label_col, '');

  if tg_op = 'INSERT' then
    v_action := 'CREATE'; v_verb := 'Added';
  elsif tg_op = 'DELETE' then
    v_action := 'DELETE'; v_verb := 'Deleted';
  else
    select array_agg(n.key order by n.key) into v_changed
    from jsonb_each(v_new) n
    where n.value is distinct from v_old -> n.key and n.key not in ('updated_at', 'archived_at');
    if v_changed is null then
      return null;
    end if;
    if (v_new ->> 'archived' = 'true' and v_old ->> 'archived' = 'false')
       or (v_new ->> 'status' = 'archived' and v_old ->> 'status' <> 'archived')
       or (v_new ->> 'account_status' = 'deactivated' and v_old ->> 'account_status' <> 'deactivated') then
      v_action := 'ARCHIVE'; v_verb := 'Archived';
    elsif (v_new ->> 'archived' = 'false' and v_old ->> 'archived' = 'true')
       or (v_old ->> 'status' = 'archived' and v_new ->> 'status' <> 'archived')
       or (v_old ->> 'account_status' = 'deactivated' and v_new ->> 'account_status' <> 'deactivated') then
      v_action := 'RESTORE'; v_verb := 'Restored';
    else
      v_action := 'UPDATE'; v_verb := 'Updated';
    end if;
  end if;

  perform app.log_activity(
    v_business_id, v_action, v_resource, app.try_uuid(v_row ->> coalesce(nullif(tg_argv[2], ''), 'id')),
    v_verb || ' ' || lower(v_resource) || coalesce(' ' || v_label, ''),
    case when v_changed is not null then jsonb_build_object('changed', array_to_string(v_changed, ', ')) end);
  return null;
end;
$$;

do $$
declare
  spec text[];
  specs text[][] := array[
    -- table, resource type, label column, id column
    ['businesses', 'Business', 'name', 'id'],
    ['stores', 'Store', 'name', 'id'],
    ['staff_members', 'Staff', 'full_name', 'id'],
    ['staff_store_access', 'Staff', '', 'staff_id'],
    ['custom_roles', 'Settings', 'name', 'id'],
    ['role_permissions', 'Settings', 'role', ''],
    ['customers', 'Customer', 'name', 'id'],
    ['partners', 'Partner', 'name', 'id'],
    ['products', 'Inventory', 'name', 'id'],
    ['product_variants', 'Inventory', 'name', 'product_id'],
    ['promotions', 'Promotion', 'name', 'id'],
    ['tax_rates', 'Tax Rate', 'name', 'id'],
    ['expense_categories', 'Expense Category', 'name', 'id'],
    ['expenses', 'Expense', 'description', 'id'],
    ['payslips', 'Payslip', '', 'id'],
    ['attendance_records', 'Attendance', '', 'id'],
    ['business_settings', 'Settings', '', 'business_id'],
    ['store_settings', 'Settings', '', 'store_id'],
    ['bank_accounts', 'Settings', 'bank_name', 'id'],
    ['capital_assets', 'Settings', 'name', 'id'],
    ['register_shifts', 'Cash Register', '', 'id'],
    ['sales', 'Sale', 'receipt_no', 'id'],
    ['sale_payments', 'Sale', '', 'sale_id'],
    ['sale_returns', 'Sale', '', 'sale_id'],
    ['tool_records', 'Tool Record', 'number', 'id']];
begin
  foreach spec slice 1 in array specs loop
    execute format('drop trigger if exists trg_00_reset_flags on public.%I', spec[1]);
    execute format('create trigger trg_00_reset_flags before insert or update or delete on public.%I
                    for each statement execute function app.reset_internal_flags()', spec[1]);
    execute format('drop trigger if exists trg_log_activity on public.%I', spec[1]);
    execute format('create trigger trg_log_activity after insert or update or delete on public.%I
                    for each row execute function app.log_row_change(%L, %L, %L)',
                   spec[1], spec[2], spec[3], spec[4]);
  end loop;
end;
$$;

-- The Activity Log is append-only for everyone, including table owners'
-- functions: no update, and delete only when the whole business goes.
create or replace function app.guard_activity_log()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.businesses b where b.id = old.business_id) then
    return old;
  end if;
  perform app.fail('forbidden', 'Activity Log entries cannot be changed or deleted.');
  return null;
end;
$$;

drop trigger if exists trg_guard_activity_log on public.activity_log;
create trigger trg_guard_activity_log before update or delete on public.activity_log
  for each row execute function app.guard_activity_log();
