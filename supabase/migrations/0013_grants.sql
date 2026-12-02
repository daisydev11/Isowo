-- 0013_grants.sql
-- Who may call what. Run last (and again after adding any function).
--
-- Postgres lets everyone execute a new function by default, and Supabase
-- also grants new functions to anon and authenticated. So: take everything
-- away first, then hand back exactly what each role needs.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end;
$$;

-- New functions created later start with no access for API roles.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema app revoke execute on functions from public, anon, authenticated;

-- Helpers the policies and the SECURITY INVOKER functions need. Schema "app"
-- is not exposed through the API, so these cannot be called over HTTP.
grant execute on function
  app.fail(text, text),
  app.try_uuid(text),
  app.is_client_call(),
  app.round2(numeric),
  app.is_member(uuid),
  app.is_owner(uuid),
  app.my_staff_id(uuid),
  app.my_allowed(uuid),
  app.can(uuid, text),
  app.can_any(uuid, text[]),
  app.can_tool(uuid, text),
  app.has_store(uuid, uuid),
  app.require_user(),
  app.require_can(uuid, text[]),
  app.require_store(uuid, uuid),
  app.business_today(uuid),
  app.set_movement(text, text, uuid, text),
  app.price_cart(uuid, uuid, jsonb, jsonb, uuid, boolean),
  app.object_business(text),
  app.can_read_object(text, text),
  app.can_write_object(text, text)
to authenticated;

-- Before sign-in: the two throttle calls and nothing else.
grant execute on function
  public.check_login_allowed(text),
  public.record_failed_login(text)
to anon, authenticated;

-- Signed-in API.
grant execute on function
  public.create_business_for_new_user(text, text, text, text, text, text, text),
  public.list_my_invites(),
  public.accept_staff_invite(uuid),
  public.record_activity(uuid, text, text, uuid, text, jsonb, text),
  public.get_onboarding_state(uuid),
  public.clear_login_attempts(),
  public.preview_sale_totals(uuid, uuid, jsonb, jsonb, uuid),
  public.complete_sale(uuid, uuid, jsonb, text, numeric, uuid, jsonb, uuid, text, uuid),
  public.record_sale_payment(uuid, text, numeric, text),
  public.void_sale(uuid, text),
  public.return_sale(uuid, text),
  public.open_register_shift(uuid, uuid, numeric),
  public.close_register_shift(uuid, numeric, text),
  public.adjust_stock(uuid, integer, uuid, text),
  public.receive_purchase_order(uuid),
  public.complete_stock_transfer(uuid),
  public.clock_in(uuid, uuid),
  public.clock_out(uuid),
  public.run_payroll(uuid, date, date),
  public.mark_payslip_paid(uuid),
  public.get_dashboard_summary(uuid, uuid, timestamptz, timestamptz, timestamptz, timestamptz),
  public.get_personal_summary(uuid),
  public.get_transactions_summary(uuid, uuid, timestamptz, timestamptz, text, uuid),
  public.get_tax_collected(uuid, uuid, timestamptz, timestamptz),
  public.get_customers_summary(uuid),
  public.get_inventory_summary(uuid, uuid),
  public.get_expenses_summary(uuid, uuid, date, date, uuid, text),
  public.get_profit_and_loss(uuid, uuid, timestamptz, timestamptz),
  public.get_staff_summary(uuid),
  public.get_staff_leaderboard(uuid, timestamptz, timestamptz),
  public.get_my_payroll_summary(uuid),
  public.get_my_attendance_summary(uuid, uuid)
, public.get_activity_summary(uuid)
to authenticated;
