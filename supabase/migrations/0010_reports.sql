-- 0010_reports.sql
-- Report queries. Unless marked otherwise these run with the caller's own
-- rights (SECURITY INVOKER), so Row Level Security decides what they count.

-- Customers with the figures the Customers page shows.
create or replace view public.customers_with_stats
with (security_invoker = true)
as
select c.*,
       coalesce(st.total_spend, 0)::numeric(14,2)  as total_spend,
       coalesce(st.visits, 0)::int                 as visits,
       st.last_visit,
       coalesce(st.balance_owed, 0)::numeric(14,2) as balance_owed
from public.customers c
left join lateral (
  select sum(s.total) as total_spend, count(*) as visits, max(s.created_at) as last_visit, sum(s.balance) as balance_owed
  from public.sales s
  where s.customer_id = c.id and s.business_id = c.business_id and s.status = 'completed'
) st on true;

-- Products with units on hand (variants summed) and stock level.
create or replace view public.products_with_stock
with (security_invoker = true)
as
select p.*,
       coalesce(v.variant_count, 0)::int as variant_count,
       (case when p.type = 'service' then 0
             when coalesce(v.variant_count, 0) > 0 then v.stock else p.quantity end)::int as stock_on_hand,
       case when p.type = 'service' then 'ok'
            when (case when coalesce(v.variant_count, 0) > 0 then v.stock else p.quantity end) <= 0 then 'out'
            when (case when coalesce(v.variant_count, 0) > 0 then v.stock else p.quantity end) <= p.reorder_level then 'low'
            else 'ok' end as stock_level
from public.products p
left join lateral (
  select count(*) as variant_count, coalesce(sum(pv.stock), 0) as stock
  from public.product_variants pv where pv.product_id = p.id
) v on true;

revoke all on public.customers_with_stats, public.products_with_stock from public, anon;
grant select on public.customers_with_stats, public.products_with_stock to authenticated, service_role;

-- ------------------------------------------------------------- dashboard
-- SECURITY DEFINER on purpose: every role opens the dashboard, but not every
-- role may read individual sales. This returns totals only, after checking
-- the caller holds the dashboard permission and works in the store.
-- The client resolves the period (today, 7d, month ...) and passes the ranges.
create or replace function public.get_dashboard_summary(
  p_business_id  uuid,
  p_store_id     uuid,
  p_from         timestamptz,
  p_to           timestamptz,
  p_compare_from timestamptz default null,
  p_compare_to   timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_tz text;
  v_fig jsonb;
  v_prev jsonb;
  v_first timestamptz;
  v_trend jsonb := '[]'::jsonb;
  v_services numeric := 0;
  v_products numeric := 0;
  v_walk_in uuid;
  v_alerts jsonb;
  v_top_items jsonb;
  v_top_customers jsonb;
  v_size jsonb;
begin
  perform app.require_can(p_business_id, 'dashboard');
  perform app.require_store(p_business_id, p_store_id);
  if p_from is null or p_to is null or p_to < p_from then
    perform app.fail('invalid', 'Choose a date range.');
  end if;
  select b.timezone into v_tz from public.businesses b where b.id = p_business_id;
  v_tz := coalesce(v_tz, 'Africa/Lagos');

  select jsonb_build_object(
           'net_revenue', coalesce(sum(s.total - s.tax_amount), 0),
           'gross_profit', coalesce(sum(s.total - s.tax_amount - s.cost_total), 0),
           'transactions', count(*),
           'avg_sale', case when count(*) > 0 then round(sum(s.total - s.tax_amount) / count(*), 2) else 0 end),
         min(s.created_at)
    into v_fig, v_first
  from public.sales s
  where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
    and s.created_at >= p_from and s.created_at <= p_to;

  if p_compare_from is not null and p_compare_to is not null then
    select jsonb_build_object(
             'net_revenue', coalesce(sum(s.total - s.tax_amount), 0),
             'gross_profit', coalesce(sum(s.total - s.tax_amount - s.cost_total), 0),
             'transactions', count(*),
             'avg_sale', case when count(*) > 0 then round(sum(s.total - s.tax_amount) / count(*), 2) else 0 end)
      into v_prev
    from public.sales s
    where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
      and s.created_at >= p_compare_from and s.created_at <= p_compare_to;
  end if;

  -- One point per local day, from the first sale in range (so "All time" does
  -- not start in the year 2000). Capped at 800 days.
  if v_first is not null then
    select coalesce(jsonb_agg(jsonb_build_object('date', d.day, 'revenue', coalesce(x.revenue, 0),
                                                 'transactions', coalesce(x.transactions, 0)) order by d.day), '[]'::jsonb)
      into v_trend
    from (select g::date as day
          from generate_series(greatest((greatest(p_from, v_first) at time zone v_tz)::date,
                                        (p_to at time zone v_tz)::date - 799),
                               (p_to at time zone v_tz)::date, interval '1 day') g) d
    left join (select (s.created_at at time zone v_tz)::date as day, sum(s.total) as revenue, count(*) as transactions
               from public.sales s
               where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
                 and s.created_at >= p_from and s.created_at <= p_to
               group by 1) x on x.day = d.day;
  end if;

  select coalesce(sum(i.line_total) filter (where i.type = 'service'), 0),
         coalesce(sum(i.line_total) filter (where i.type = 'product'), 0)
    into v_services, v_products
  from public.sale_items i
  join public.sales s on s.id = i.sale_id
  where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
    and s.created_at >= p_from and s.created_at <= p_to;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.revenue desc), '[]'::jsonb) into v_top_items
  from (select i.product_id, max(i.name) as name, sum(i.quantity)::int as quantity, sum(i.line_total) as revenue
        from public.sale_items i
        join public.sales s on s.id = i.sale_id
        where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
          and s.created_at >= p_from and s.created_at <= p_to
        group by i.product_id order by sum(i.line_total) desc limit 5) t;

  select c.id into v_walk_in from public.customers c where c.business_id = p_business_id and c.is_walk_in;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.spend desc), '[]'::jsonb) into v_top_customers
  from (select s.customer_id, max(s.customer_name) as name, count(*)::int as visits, sum(s.total) as spend
        from public.sales s
        where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
          and s.created_at >= p_from and s.created_at <= p_to and s.customer_id is distinct from v_walk_in
        group by s.customer_id order by sum(s.total) desc limit 5) t;

  select jsonb_build_object(
           'out', count(*) filter (where a.level = 'out'),
           'low', count(*) filter (where a.level = 'low'),
           'items', coalesce(jsonb_agg(to_jsonb(a) order by a.left_count) filter (where a.rn <= 50), '[]'::jsonb))
    into v_alerts
  from (select x.*, row_number() over (order by x.left_count) as rn
        from (select p.id as product_id, v.id as variant_id,
                     p.name || coalesce(' - ' || v.name, '') as name, p.reorder_level,
                     coalesce(v.stock, p.quantity) as left_count,
                     case when coalesce(v.stock, p.quantity) <= 0 then 'out' else 'low' end as level
              from public.products p
              left join public.product_variants v on v.product_id = p.id
              where p.business_id = p_business_id and p.store_id = p_store_id
                and p.status = 'active' and p.type = 'product'
                and coalesce(v.stock, p.quantity) <= p.reorder_level) x) a;

  select jsonb_build_object(
    'customers', (select count(*) from public.customers c where c.business_id = p_business_id and not c.archived and not c.is_walk_in),
    'staff', (select count(*) from public.staff_members s where s.business_id = p_business_id and s.account_status <> 'deactivated'),
    'catalogue', count(*),
    'products', count(*) filter (where p.type = 'product'),
    'services', count(*) filter (where p.type = 'service'))
    into v_size
  from public.products p
  where p.business_id = p_business_id and p.store_id = p_store_id and p.status = 'active';

  return v_fig || jsonb_build_object(
    'range', jsonb_build_object('from', p_from, 'to', p_to),
    'compare_range', case when v_prev is not null then jsonb_build_object('from', p_compare_from, 'to', p_compare_to) end,
    'previous', v_prev,
    'trend', v_trend,
    'revenue_mix', jsonb_build_object(
      'services', v_services, 'products', v_products,
      'services_pct', case when v_services + v_products > 0 then round(v_services / (v_services + v_products) * 100) else 0 end,
      'products_pct', case when v_services + v_products > 0 then round(v_products / (v_services + v_products) * 100) else 0 end),
    'business_size', v_size,
    'stock_alerts', v_alerts,
    'top_items', v_top_items,
    'top_customers', v_top_customers);
end;
$$;

-- The Personal tab: the signed-in person's own pay and achievements.
create or replace function public.get_personal_summary(p_business_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  with me as (select app.my_staff_id(p_business_id) as staff_id),
  billed as (select count(*)::int as n from public.sales s
             where s.business_id = p_business_id and s.billed_by_id = auth.uid() and s.status = 'completed')
  select jsonb_build_object(
    'full_name', (select s.full_name from public.staff_members s, me where s.id = me.staff_id),
    'open_period', (select jsonb_build_object('period_start', p.period_start, 'period_end', p.period_end)
                    from public.payslips p, me where p.staff_id = me.staff_id and p.status = 'pending'
                    order by p.period_end desc limit 1),
    'last_paid_at', (select max(p.paid_at) from public.payslips p, me where p.staff_id = me.staff_id),
    'points', (select n * 10 from billed),
    'badges', (select to_jsonb(array_remove(array[case when n >= 1 then 'First sale' end,
                                                   case when n >= 25 then '25 sales' end,
                                                   case when n >= 100 then '100 sales' end], null)) from billed),
    'verified', exists (select 1 from me where me.staff_id is not null));
$$;

-- ----------------------------------------------------------------- sales
-- p_store_id null means every store the caller can see.
create or replace function public.get_transactions_summary(
  p_business_id    uuid,
  p_store_id       uuid default null,
  p_from           timestamptz default null,
  p_to             timestamptz default null,
  p_payment_status text default null,
  p_customer_id    uuid default null)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select jsonb_build_object(
    'transaction_value', coalesce(sum(s.total) filter (where s.status = 'completed'), 0),
    'returns_value', coalesce(sum(s.total) filter (where s.status = 'returned'), 0),
    'gross_value', coalesce(sum(s.total) filter (where s.status in ('completed', 'returned')), 0),
    'completed_sales', count(*) filter (where s.status = 'completed'),
    'avg_sale_net', coalesce(round(avg(s.total) filter (where s.status = 'completed'), 2), 0))
  from public.sales s
  where s.business_id = p_business_id
    and (p_store_id is null or s.store_id = p_store_id)
    and (p_from is null or s.created_at >= p_from)
    and (p_to is null or s.created_at <= p_to)
    and (p_payment_status is null or s.payment_status = p_payment_status)
    and (p_customer_id is null or s.customer_id = p_customer_id);
$$;

-- Tax taken on completed sales in a store, grouped by rate.
create or replace function public.get_tax_collected(
  p_business_id uuid,
  p_store_id    uuid,
  p_from        timestamptz default null,
  p_to          timestamptz default null)
returns table (tax_rate_id uuid, name text, rate numeric, sales bigint, collected numeric)
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select t.tax_rate_id, max(t.name), max(t.rate), count(distinct t.sale_id), sum(t.amount)
  from public.sale_tax_lines t
  join public.sales s on s.id = t.sale_id
  where s.business_id = p_business_id and s.store_id = p_store_id and s.status = 'completed'
    and (p_from is null or s.created_at >= p_from)
    and (p_to is null or s.created_at <= p_to)
  group by t.tax_rate_id, t.name, t.rate;
$$;

-- ------------------------------------------------------------- customers
create or replace function public.get_customers_summary(p_business_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select jsonb_build_object(
    'active', count(*) filter (where not c.archived),
    'archived', count(*) filter (where c.archived),
    'new_this_month', count(*) filter (where not c.archived and not c.is_walk_in
        and c.created_at >= date_trunc('month', now() at time zone b.timezone) at time zone b.timezone),
    'avg_spend', coalesce(round(avg(c.total_spend) filter (where not c.archived and c.visits > 0), 2), 0),
    'inactive_30d', count(*) filter (where not c.archived
        and (c.last_visit is null or c.last_visit < now() - interval '30 days')))
  from public.customers_with_stats c
  join public.businesses b on b.id = c.business_id
  where c.business_id = p_business_id;
$$;

-- ------------------------------------------------------------- inventory
create or replace function public.get_inventory_summary(p_business_id uuid, p_store_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  with items as (
    select p.*,
           (select coalesce(sum(v.stock * coalesce(v.cost_price, p.cost_price)), 0)
            from public.product_variants v where v.product_id = p.id) as variant_cost,
           (select coalesce(sum(v.stock * coalesce(v.selling_price, p.selling_price)), 0)
            from public.product_variants v where v.product_id = p.id) as variant_retail
    from public.products_with_stock p
    where p.business_id = p_business_id and p.store_id = p_store_id),
  totals as (
    select
      coalesce(sum(case when variant_count > 0 then variant_cost else quantity * cost_price end)
               filter (where status = 'active' and type = 'product'), 0) as cost,
      coalesce(sum(case when variant_count > 0 then variant_retail else quantity * selling_price end)
               filter (where status = 'active' and type = 'product'), 0) as retail,
      count(*) filter (where status = 'active' and type = 'product' and stock_level <> 'ok') as low,
      count(*) filter (where status = 'active') as active,
      count(*) filter (where status = 'draft') as draft,
      count(*) filter (where status = 'archived') as archived
    from items)
  select jsonb_build_object(
    'total_cost_value', cost,
    'total_retail_value', retail,
    'projected_margin_pct', case when retail > 0 then round((retail - cost) / retail * 100, 2) else 0 end,
    'low_stock_count', low,
    'counts', jsonb_build_object('active', active, 'draft', draft, 'archived', archived))
  from totals;
$$;

-- -------------------------------------------------------------- expenses
create or replace function public.get_expenses_summary(
  p_business_id    uuid,
  p_store_id       uuid,
  p_from           date default null,
  p_to             date default null,
  p_category_id    uuid default null,
  p_payment_method text default null)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select jsonb_build_object('total', coalesce(sum(e.amount), 0), 'count', count(*))
  from public.expenses e
  where e.business_id = p_business_id and e.store_id = p_store_id
    and (p_from is null or e.expense_date >= p_from)
    and (p_to is null or e.expense_date <= p_to)
    and (p_category_id is null or e.category_id = p_category_id)
    and (p_payment_method is null or e.payment_method = p_payment_method);
$$;

-- Profit and loss for a store: sales, cost of goods and expenses.
create or replace function public.get_profit_and_loss(
  p_business_id uuid,
  p_store_id    uuid,
  p_from        timestamptz,
  p_to          timestamptz)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  with s as (
    select coalesce(sum(total - tax_amount), 0) as revenue, coalesce(sum(cost_total), 0) as cogs,
           coalesce(sum(tax_amount), 0) as tax
    from public.sales
    where business_id = p_business_id and store_id = p_store_id and status = 'completed'
      and created_at >= p_from and created_at <= p_to),
  e as (
    select coalesce(sum(x.amount), 0) as total,
           coalesce(jsonb_agg(jsonb_build_object('category', x.name, 'amount', x.amount) order by x.amount desc), '[]'::jsonb) as by_category
    from (select c.name, sum(ex.amount) as amount
          from public.expenses ex
          join public.expense_categories c on c.id = ex.category_id
          join public.businesses b on b.id = ex.business_id
          where ex.business_id = p_business_id and ex.store_id = p_store_id
            and ex.expense_date >= (p_from at time zone b.timezone)::date
            and ex.expense_date <= (p_to at time zone b.timezone)::date
          group by c.name) x)
  select jsonb_build_object(
    'revenue', s.revenue, 'cost_of_goods', s.cogs, 'gross_profit', s.revenue - s.cogs,
    'tax_collected', s.tax, 'expenses', e.total, 'expenses_by_category', e.by_category,
    'net_profit', s.revenue - s.cogs - e.total)
  from s, e;
$$;

-- ----------------------------------------------------------------- staff
create or replace function public.get_staff_summary(p_business_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select jsonb_build_object(
    'active', count(*) filter (where account_status = 'active'),
    'contract_pending', count(*) filter (where account_status = 'contract_pending'),
    'invite_pending', count(*) filter (where account_status = 'invite_pending'),
    'deactivated', count(*) filter (where account_status = 'deactivated'))
  from public.staff_members
  where business_id = p_business_id;
$$;

-- Sales billed per person, for Leaderboard and Staff Performance.
create or replace function public.get_staff_leaderboard(
  p_business_id uuid,
  p_from        timestamptz default null,
  p_to          timestamptz default null)
returns table (billed_by_id uuid, billed_by_staff_id uuid, name text, sales bigint, revenue numeric)
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select s.billed_by_id, s.billed_by_staff_id, max(s.billed_by_name), count(*), sum(s.total)
  from public.sales s
  where s.business_id = p_business_id and s.status = 'completed'
    and (p_from is null or s.created_at >= p_from)
    and (p_to is null or s.created_at <= p_to)
  group by s.billed_by_id, s.billed_by_staff_id
  order by sum(s.total) desc;
$$;

-- The signed-in person's pay for the current month.
create or replace function public.get_my_payroll_summary(p_business_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  with me as (
    select s.*, b.timezone, coalesce(ss.commission_enabled, true) as commission_enabled
    from public.staff_members s
    join public.businesses b on b.id = s.business_id
    left join public.store_settings ss on ss.store_id = s.store_id
    where s.id = app.my_staff_id(p_business_id)),
  c as (
    select case when me.commission_enabled and me.commission_rate > 0 then
             round(coalesce((select sum(sa.total) from public.sales sa
                             where sa.business_id = me.business_id and sa.billed_by_id = me.user_id
                               and sa.status = 'completed'
                               and sa.created_at >= date_trunc('month', now() at time zone me.timezone) at time zone me.timezone), 0)
                   * me.commission_rate / 100, 2)
           else 0 end as commission
    from me)
  select jsonb_build_object(
    'period_start', (select date_trunc('month', now() at time zone me.timezone)::date from me),
    'estimated_take_home', coalesce((select me.monthly_salary + c.commission + me.transport_allowance from me, c), 0),
    'commission_earned', coalesce((select c.commission from c), 0),
    'transport_allowance', coalesce((select me.transport_allowance from me), 0),
    'last_paid_at', (select max(p.paid_at) from public.payslips p, me where p.staff_id = me.id and p.status = 'paid'));
$$;

-- The signed-in person's attendance this month in a store.
create or replace function public.get_my_attendance_summary(p_business_id uuid, p_store_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  with me as (select app.my_staff_id(p_business_id) as staff_id, app.business_today(p_business_id) as today),
  mine as (select a.* from public.attendance_records a, me
           where a.staff_id = me.staff_id and a.work_date >= date_trunc('month', me.today)::date)
  select jsonb_build_object(
    'enabled', coalesce((select ss.attendance_enabled from public.store_settings ss where ss.store_id = p_store_id), false),
    'today', (select to_jsonb(m) from mine m, me where m.work_date = me.today),
    'hours_this_month', coalesce((select round(sum(hours_worked), 1) from mine), 0),
    'late_arrivals', (select count(*) from mine where status = 'late'),
    'absences', (select count(*) from mine where status = 'absent'));
$$;

-- -------------------------------------------------------------- activity
create or replace function public.get_activity_summary(p_business_id uuid)
returns jsonb
language sql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
  select jsonb_build_object(
    'entries', count(*),
    'failed', count(*) filter (where status = 'failed'),
    'active_users', count(distinct user_id))
  from public.activity_log
  where business_id = p_business_id;
$$;
