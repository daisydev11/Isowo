-- 0005_rls.sql
-- Row Level Security on every table, table privileges, and the policies.
--
-- Reading the policy list: each entry is
--   table, policy name, command, USING expression, WITH CHECK expression
-- All policies are for the "authenticated" role only. "anon" has no table
-- privileges and no policies. A table with no policy for a command (for
-- example INSERT on sales) cannot be written by any API client: those writes
-- happen only inside the server functions.
--
-- Permission ids are the page ids the app already uses in Settings > Roles
-- (dashboard, customers, staff, partners, inventory, new-sale, transactions,
-- promotions, expenses, taxes, settings, activity-log) plus two that guard
-- sensitive actions: payroll and void-sale.

create or replace function app.can_tool(p_business_id uuid, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select case p_kind
    when 'purchase-order' then app.can_any(p_business_id, 'inventory', 'purchase-orders')
    when 'stock-transfer' then app.can_any(p_business_id, 'inventory', 'stock-transfers')
    when 'quote'          then app.can_any(p_business_id, 'new-sale', 'quotes')
    when 'booking'        then app.can_any(p_business_id, 'new-sale', 'bookings')
    else false
  end;
$$;

do $$
declare
  t text;
  all_tables text[] := array[
    'profiles', 'businesses', 'stores', 'custom_roles', 'role_permissions', 'staff_members', 'staff_store_access',
    'customers', 'partners', 'product_categories', 'products', 'product_variants', 'stock_movements',
    'promotions', 'tax_rates', 'sales', 'sale_items', 'sale_tax_lines', 'sale_payments', 'sale_returns',
    'sale_drafts', 'register_shifts', 'expense_categories', 'expenses', 'payslips', 'attendance_records',
    'business_settings', 'store_settings', 'bank_accounts', 'capital_assets', 'tool_records', 'tool_record_lines',
    'activity_log', 'subscriptions', 'subscription_events', 'referral_codes', 'referrals',
    'business_counters', 'login_attempts'];
  -- Tables an API client may read (subject to policies).
  readable text[] := array[
    'profiles', 'businesses', 'stores', 'custom_roles', 'role_permissions', 'staff_members', 'staff_store_access',
    'customers', 'partners', 'product_categories', 'products', 'product_variants', 'stock_movements',
    'promotions', 'tax_rates', 'sales', 'sale_items', 'sale_tax_lines', 'sale_payments', 'sale_returns',
    'sale_drafts', 'register_shifts', 'expense_categories', 'expenses', 'payslips', 'attendance_records',
    'business_settings', 'store_settings', 'bank_accounts', 'capital_assets', 'tool_records', 'tool_record_lines',
    'activity_log', 'subscriptions', 'referral_codes', 'referrals'];
  -- Tables an API client may insert into, update and delete from (subject to policies).
  writable text[] := array[
    'custom_roles', 'staff_members', 'staff_store_access', 'customers', 'partners', 'product_categories',
    'products', 'product_variants', 'promotions', 'tax_rates', 'sale_drafts', 'expense_categories', 'expenses',
    'payslips', 'attendance_records', 'bank_accounts', 'capital_assets', 'tool_records', 'tool_record_lines'];
  -- Insert and update only: these rows are never deleted by a client.
  upsertable text[] := array['profiles', 'stores', 'role_permissions'];
  -- Update only.
  updatable text[] := array['businesses', 'business_settings', 'store_settings'];
begin
  foreach t in array all_tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
  foreach t in array readable loop
    execute format('grant select on table public.%I to authenticated', t);
  end loop;
  foreach t in array writable loop
    execute format('grant insert, update, delete on table public.%I to authenticated', t);
  end loop;
  foreach t in array upsertable loop
    execute format('grant insert, update on table public.%I to authenticated', t);
  end loop;
  foreach t in array updatable loop
    execute format('grant update on table public.%I to authenticated', t);
  end loop;
end;
$$;

do $$
declare
  p text[];
  policies text[][] := array[
    -- ------------------------------------------------------------ profiles
    ['profiles', 'profiles_select_own', 'select', 'id = auth.uid()', ''],
    ['profiles', 'profiles_insert_own', 'insert', '', 'id = auth.uid()'],
    ['profiles', 'profiles_update_own', 'update', 'id = auth.uid()', 'id = auth.uid()'],

    -- ---------------------------------------------------------- businesses
    -- Created only by create_business_for_new_user(). Never deleted by a client.
    ['businesses', 'businesses_select_member', 'select', 'app.is_member(id)', ''],
    ['businesses', 'businesses_update_settings', 'update', 'app.can(id, ''settings'')', 'app.can(id, ''settings'')'],

    -- -------------------------------------------------------------- stores
    ['stores', 'stores_select_member', 'select', 'app.is_member(business_id)', ''],
    ['stores', 'stores_insert_settings', 'insert', '', 'app.can(business_id, ''settings'')'],
    ['stores', 'stores_update_settings', 'update', 'app.can(business_id, ''settings'')', 'app.can(business_id, ''settings'')'],

    -- --------------------------------------------------------------- roles
    ['custom_roles', 'custom_roles_select_member', 'select', 'app.is_member(business_id)', ''],
    ['custom_roles', 'custom_roles_insert_owner', 'insert', '', 'app.is_owner(business_id)'],
    ['custom_roles', 'custom_roles_update_owner', 'update', 'app.is_owner(business_id)', 'app.is_owner(business_id)'],
    ['custom_roles', 'custom_roles_delete_owner', 'delete', 'app.is_owner(business_id)', ''],
    ['role_permissions', 'role_permissions_select_member', 'select', 'app.is_member(business_id)', ''],
    ['role_permissions', 'role_permissions_insert_owner', 'insert', '', 'app.is_owner(business_id)'],
    ['role_permissions', 'role_permissions_update_owner', 'update', 'app.is_owner(business_id)', 'app.is_owner(business_id)'],

    -- --------------------------------------------------------------- staff
    -- Everyone sees their own row; people with the Staff page see the team.
    -- Further limits (who may grant what) are in the guard_staff trigger.
    ['staff_members', 'staff_select', 'select', 'user_id = auth.uid() or app.can_any(business_id, ''staff'', ''payroll'')', ''],
    ['staff_members', 'staff_insert', 'insert', '', 'app.can(business_id, ''staff'') and app.has_store(business_id, store_id)'],
    ['staff_members', 'staff_update', 'update', 'app.can(business_id, ''staff'')', 'app.can(business_id, ''staff'')'],
    ['staff_members', 'staff_delete', 'delete', 'app.can(business_id, ''staff'')', ''],
    ['staff_store_access', 'staff_store_access_select', 'select', 'staff_id = app.my_staff_id(business_id) or app.can(business_id, ''staff'')', ''],
    ['staff_store_access', 'staff_store_access_insert_owner', 'insert', '', 'app.is_owner(business_id)'],
    ['staff_store_access', 'staff_store_access_update_owner', 'update', 'app.is_owner(business_id)', 'app.is_owner(business_id)'],
    ['staff_store_access', 'staff_store_access_delete_owner', 'delete', 'app.is_owner(business_id)', ''],

    -- ----------------------------------------------------------- customers
    ['customers', 'customers_select', 'select', 'app.can_any(business_id, ''customers'', ''new-sale'', ''transactions'')', ''],
    ['customers', 'customers_insert', 'insert', '', 'app.can_any(business_id, ''customers'', ''new-sale'')'],
    ['customers', 'customers_update', 'update', 'app.can(business_id, ''customers'')', 'app.can(business_id, ''customers'')'],
    ['customers', 'customers_delete', 'delete', 'app.can(business_id, ''customers'')', ''],

    -- ------------------------------------------------------------ partners
    ['partners', 'partners_select', 'select', 'app.can_any(business_id, ''partners'', ''inventory'')', ''],
    ['partners', 'partners_insert', 'insert', '', 'app.can(business_id, ''partners'')'],
    ['partners', 'partners_update', 'update', 'app.can(business_id, ''partners'')', 'app.can(business_id, ''partners'')'],
    ['partners', 'partners_delete', 'delete', 'app.can(business_id, ''partners'')', ''],

    -- ----------------------------------------------------------- catalogue
    ['product_categories', 'product_categories_select', 'select', 'app.can_any(business_id, ''inventory'', ''new-sale'', ''transactions'')', ''],
    ['product_categories', 'product_categories_insert', 'insert', '', 'app.can(business_id, ''inventory'')'],
    ['product_categories', 'product_categories_update', 'update', 'app.can(business_id, ''inventory'')', 'app.can(business_id, ''inventory'')'],
    ['product_categories', 'product_categories_delete', 'delete', 'app.can(business_id, ''inventory'')', ''],
    ['products', 'products_select', 'select', 'app.can_any(business_id, ''inventory'', ''new-sale'', ''transactions'') and app.has_store(business_id, store_id)', ''],
    ['products', 'products_insert', 'insert', '', 'app.can(business_id, ''inventory'') and app.has_store(business_id, store_id)'],
    ['products', 'products_update', 'update', 'app.can(business_id, ''inventory'') and app.has_store(business_id, store_id)', 'app.can(business_id, ''inventory'') and app.has_store(business_id, store_id)'],
    ['products', 'products_delete', 'delete', 'app.can(business_id, ''inventory'') and app.has_store(business_id, store_id)', ''],
    ['product_variants', 'product_variants_select', 'select', 'app.can_any(business_id, ''inventory'', ''new-sale'', ''transactions'') and exists (select 1 from public.products p where p.id = product_id and p.business_id = product_variants.business_id and app.has_store(p.business_id, p.store_id))', ''],
    ['product_variants', 'product_variants_insert', 'insert', '', 'app.can(business_id, ''inventory'') and exists (select 1 from public.products p where p.id = product_id and p.business_id = product_variants.business_id and app.has_store(p.business_id, p.store_id))'],
    ['product_variants', 'product_variants_update', 'update', 'app.can(business_id, ''inventory'') and exists (select 1 from public.products p where p.id = product_id and p.business_id = product_variants.business_id and app.has_store(p.business_id, p.store_id))', 'app.can(business_id, ''inventory'') and exists (select 1 from public.products p where p.id = product_id and p.business_id = product_variants.business_id and app.has_store(p.business_id, p.store_id))'],
    ['product_variants', 'product_variants_delete', 'delete', 'app.can(business_id, ''inventory'') and exists (select 1 from public.products p where p.id = product_id and p.business_id = product_variants.business_id and app.has_store(p.business_id, p.store_id))', ''],
    -- Written by trigger only.
    ['stock_movements', 'stock_movements_select', 'select', 'app.can(business_id, ''inventory'') and app.has_store(business_id, store_id)', ''],

    -- --------------------------------------------------- promotions, taxes
    ['promotions', 'promotions_select', 'select', 'app.can_any(business_id, ''promotions'', ''new-sale'', ''transactions'')', ''],
    ['promotions', 'promotions_insert', 'insert', '', 'app.can(business_id, ''promotions'')'],
    ['promotions', 'promotions_update', 'update', 'app.can(business_id, ''promotions'')', 'app.can(business_id, ''promotions'')'],
    ['promotions', 'promotions_delete', 'delete', 'app.can(business_id, ''promotions'')', ''],
    ['tax_rates', 'tax_rates_select', 'select', 'app.can_any(business_id, ''taxes'', ''new-sale'', ''transactions'') and app.has_store(business_id, store_id)', ''],
    ['tax_rates', 'tax_rates_insert', 'insert', '', 'app.can(business_id, ''taxes'') and app.has_store(business_id, store_id)'],
    ['tax_rates', 'tax_rates_update', 'update', 'app.can(business_id, ''taxes'') and app.has_store(business_id, store_id)', 'app.can(business_id, ''taxes'') and app.has_store(business_id, store_id)'],
    ['tax_rates', 'tax_rates_delete', 'delete', 'app.can(business_id, ''taxes'') and app.has_store(business_id, store_id)', ''],

    -- --------------------------------------------------------------- sales
    -- Read only. People with Transactions see the store's sales; everyone
    -- else sees the sales they billed. Writes go through complete_sale(),
    -- record_sale_payment(), void_sale() and return_sale().
    ['sales', 'sales_select', 'select', 'app.has_store(business_id, store_id) and (app.can(business_id, ''transactions'') or billed_by_id = auth.uid())', ''],
    ['sale_items', 'sale_items_select', 'select', 'exists (select 1 from public.sales s where s.id = sale_id and s.business_id = sale_items.business_id)', ''],
    ['sale_tax_lines', 'sale_tax_lines_select', 'select', 'exists (select 1 from public.sales s where s.id = sale_id and s.business_id = sale_tax_lines.business_id)', ''],
    ['sale_payments', 'sale_payments_select', 'select', 'exists (select 1 from public.sales s where s.id = sale_id and s.business_id = sale_payments.business_id)', ''],
    ['sale_returns', 'sale_returns_select', 'select', 'exists (select 1 from public.sales s where s.id = sale_id and s.business_id = sale_returns.business_id)', ''],
    -- Drafts are private to the person who saved them.
    ['sale_drafts', 'sale_drafts_select', 'select', 'created_by = auth.uid() and app.can(business_id, ''new-sale'') and app.has_store(business_id, store_id)', ''],
    ['sale_drafts', 'sale_drafts_insert', 'insert', '', 'created_by = auth.uid() and app.can(business_id, ''new-sale'') and app.has_store(business_id, store_id)'],
    ['sale_drafts', 'sale_drafts_update', 'update', 'created_by = auth.uid() and app.can(business_id, ''new-sale'') and app.has_store(business_id, store_id)', 'created_by = auth.uid() and app.can(business_id, ''new-sale'') and app.has_store(business_id, store_id)'],
    ['sale_drafts', 'sale_drafts_delete', 'delete', 'created_by = auth.uid() and app.can(business_id, ''new-sale'') and app.has_store(business_id, store_id)', ''],
    -- Opened and closed through open_register_shift() / close_register_shift().
    ['register_shifts', 'register_shifts_select', 'select', 'app.has_store(business_id, store_id) and (app.can(business_id, ''transactions'') or opened_by = auth.uid())', ''],

    -- ------------------------------------------------------------ expenses
    ['expense_categories', 'expense_categories_select', 'select', 'app.can(business_id, ''expenses'')', ''],
    ['expense_categories', 'expense_categories_insert', 'insert', '', 'app.can(business_id, ''expenses'')'],
    ['expense_categories', 'expense_categories_update', 'update', 'app.can(business_id, ''expenses'')', 'app.can(business_id, ''expenses'')'],
    ['expense_categories', 'expense_categories_delete', 'delete', 'app.can(business_id, ''expenses'')', ''],
    ['expenses', 'expenses_select', 'select', 'app.can(business_id, ''expenses'') and app.has_store(business_id, store_id)', ''],
    ['expenses', 'expenses_insert', 'insert', '', 'app.can(business_id, ''expenses'') and app.has_store(business_id, store_id)'],
    ['expenses', 'expenses_update', 'update', 'app.can(business_id, ''expenses'') and app.has_store(business_id, store_id)', 'app.can(business_id, ''expenses'') and app.has_store(business_id, store_id)'],
    ['expenses', 'expenses_delete', 'delete', 'app.can(business_id, ''expenses'') and app.has_store(business_id, store_id)', ''],

    -- ------------------------------------------------- payroll, attendance
    -- Staff see their own payslips only. Running payroll needs the payroll
    -- permission, and nobody but the owner can write their own payslip.
    ['payslips', 'payslips_select', 'select', 'staff_id = app.my_staff_id(business_id) or app.can(business_id, ''payroll'')', ''],
    ['payslips', 'payslips_insert', 'insert', '', 'app.can(business_id, ''payroll'') and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))'],
    ['payslips', 'payslips_update', 'update', 'app.can(business_id, ''payroll'') and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))', 'app.can(business_id, ''payroll'') and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))'],
    ['payslips', 'payslips_delete', 'delete', 'app.can(business_id, ''payroll'') and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))', ''],
    -- Staff see their own attendance only and change it only through
    -- clock_in() / clock_out(). People with the Staff page can correct other
    -- people's records in their stores, never their own.
    ['attendance_records', 'attendance_select', 'select', 'staff_id = app.my_staff_id(business_id) or (app.can(business_id, ''staff'') and app.has_store(business_id, store_id))', ''],
    ['attendance_records', 'attendance_insert', 'insert', '', 'app.can(business_id, ''staff'') and app.has_store(business_id, store_id) and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))'],
    ['attendance_records', 'attendance_update', 'update', 'app.can(business_id, ''staff'') and app.has_store(business_id, store_id) and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))', 'app.can(business_id, ''staff'') and app.has_store(business_id, store_id) and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))'],
    ['attendance_records', 'attendance_delete', 'delete', 'app.can(business_id, ''staff'') and app.has_store(business_id, store_id) and (app.is_owner(business_id) or staff_id is distinct from app.my_staff_id(business_id))', ''],

    -- ------------------------------------------------------------ settings
    ['business_settings', 'business_settings_select', 'select', 'app.is_member(business_id)', ''],
    ['business_settings', 'business_settings_update', 'update', 'app.can(business_id, ''settings'')', 'app.can(business_id, ''settings'')'],
    ['store_settings', 'store_settings_select', 'select', 'app.has_store(business_id, store_id)', ''],
    ['store_settings', 'store_settings_update', 'update', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)'],
    ['bank_accounts', 'bank_accounts_select', 'select', 'app.has_store(business_id, store_id)', ''],
    ['bank_accounts', 'bank_accounts_insert', 'insert', '', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)'],
    ['bank_accounts', 'bank_accounts_update', 'update', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)'],
    ['bank_accounts', 'bank_accounts_delete', 'delete', 'app.can(business_id, ''settings'') and app.has_store(business_id, store_id)', ''],
    ['capital_assets', 'capital_assets_select', 'select', 'app.can(business_id, ''settings'')', ''],
    ['capital_assets', 'capital_assets_insert', 'insert', '', 'app.can(business_id, ''settings'') and (store_id is null or app.has_store(business_id, store_id))'],
    ['capital_assets', 'capital_assets_update', 'update', 'app.can(business_id, ''settings'')', 'app.can(business_id, ''settings'') and (store_id is null or app.has_store(business_id, store_id))'],
    ['capital_assets', 'capital_assets_delete', 'delete', 'app.can(business_id, ''settings'')', ''],

    -- --------------------------------------------------------------- tools
    -- A transfer shows in the store it leaves and the store it reaches; only
    -- the sending store can change it.
    ['tool_records', 'tool_records_select', 'select', 'app.can_tool(business_id, kind) and (app.has_store(business_id, store_id) or (dest_store_id is not null and app.has_store(business_id, dest_store_id)))', ''],
    ['tool_records', 'tool_records_insert', 'insert', '', 'app.can_tool(business_id, kind) and app.has_store(business_id, store_id)'],
    ['tool_records', 'tool_records_update', 'update', 'app.can_tool(business_id, kind) and app.has_store(business_id, store_id)', 'app.can_tool(business_id, kind) and app.has_store(business_id, store_id)'],
    ['tool_records', 'tool_records_delete', 'delete', 'app.can_tool(business_id, kind) and app.has_store(business_id, store_id)', ''],
    ['tool_record_lines', 'tool_record_lines_select', 'select', 'exists (select 1 from public.tool_records r where r.id = record_id and r.business_id = tool_record_lines.business_id)', ''],
    ['tool_record_lines', 'tool_record_lines_insert', 'insert', '', 'exists (select 1 from public.tool_records r where r.id = record_id and r.business_id = tool_record_lines.business_id and app.can_tool(r.business_id, r.kind) and app.has_store(r.business_id, r.store_id))'],
    ['tool_record_lines', 'tool_record_lines_update', 'update', 'exists (select 1 from public.tool_records r where r.id = record_id and r.business_id = tool_record_lines.business_id and app.can_tool(r.business_id, r.kind) and app.has_store(r.business_id, r.store_id))', 'exists (select 1 from public.tool_records r where r.id = record_id and r.business_id = tool_record_lines.business_id and app.can_tool(r.business_id, r.kind) and app.has_store(r.business_id, r.store_id))'],
    ['tool_record_lines', 'tool_record_lines_delete', 'delete', 'exists (select 1 from public.tool_records r where r.id = record_id and r.business_id = tool_record_lines.business_id and app.can_tool(r.business_id, r.kind) and app.has_store(r.business_id, r.store_id))', ''],

    -- --------------------------------------------------- audit and billing
    -- Read only for clients. Entries are written by triggers and functions.
    ['activity_log', 'activity_log_select', 'select', 'app.can(business_id, ''activity-log'')', ''],
    -- Read only for clients. The service role writes billing state.
    ['subscriptions', 'subscriptions_select_member', 'select', 'app.is_member(business_id)', ''],
    ['referral_codes', 'referral_codes_select_member', 'select', 'app.is_member(business_id)', ''],
    ['referrals', 'referrals_select_referrer', 'select', 'app.can(referrer_business_id, ''settings'')', '']
    -- subscription_events, business_counters, login_attempts: no policies, no client access.
  ];
begin
  foreach p slice 1 in array policies loop
    execute format('drop policy if exists %I on public.%I', p[2], p[1]);
    execute format('create policy %I on public.%I for %s to authenticated %s %s',
      p[2], p[1], p[3],
      case when p[4] <> '' then 'using (' || p[4] || ')' else '' end,
      case when p[5] <> '' then 'with check (' || p[5] || ')' else '' end);
  end loop;
end;
$$;
