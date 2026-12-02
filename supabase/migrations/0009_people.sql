-- 0009_people.sql
-- Attendance (clock in, clock out) and payroll.

-- Today's date where the business is, not where the server is.
create or replace function app.business_today(p_business_id uuid)
returns date
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select (now() at time zone coalesce((select b.timezone from public.businesses b where b.id = p_business_id), 'Africa/Lagos'))::date;
$$;

-- Clock in for today in a store. Late when the local time is past the
-- store's opening time plus its grace minutes.
create or replace function public.clock_in(p_business_id uuid, p_store_id uuid)
returns public.attendance_records
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_staff public.staff_members;
  v_settings public.store_settings;
  v_tz text;
  v_local timestamp;
  v_status text;
  v_record public.attendance_records;
begin
  perform app.require_user();
  v_staff := app.my_staff(p_business_id);
  if v_staff.id is null then
    perform app.fail('forbidden', 'Your staff profile is missing.');
  end if;
  perform app.require_store(p_business_id, p_store_id);
  select * into v_settings from public.store_settings ss where ss.store_id = p_store_id;
  if not found or not v_settings.attendance_enabled then
    perform app.fail('invalid', 'This store does not track attendance.');
  end if;

  select b.timezone into v_tz from public.businesses b where b.id = p_business_id;
  v_local := now() at time zone coalesce(v_tz, 'Africa/Lagos');
  v_status := case when v_local::time > v_settings.opening_time + make_interval(mins => v_settings.late_after_minutes)
                   then 'late' else 'present' end;

  perform set_config('app.skip_activity', 'on', true);
  begin
    insert into public.attendance_records (business_id, store_id, staff_id, work_date, clock_in, status)
    values (p_business_id, p_store_id, v_staff.id, v_local::date, now(), v_status)
    returning * into v_record;
  exception when unique_violation then
    perform app.fail('conflict', 'You have already clocked in today.');
  end;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(p_business_id, 'CLOCK_IN', 'Attendance', v_record.id,
    'Clocked in' || case when v_status = 'late' then ' (late)' else '' end);
  return v_record;
end;
$$;

create or replace function public.clock_out(p_business_id uuid)
returns public.attendance_records
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_staff public.staff_members;
  v_record public.attendance_records;
begin
  perform app.require_user();
  v_staff := app.my_staff(p_business_id);
  if v_staff.id is null then
    perform app.fail('forbidden', 'Your staff profile is missing.');
  end if;
  select * into v_record from public.attendance_records a
  where a.staff_id = v_staff.id and a.work_date = app.business_today(p_business_id)
  for update;
  if not found or v_record.clock_in is null then
    perform app.fail('invalid', 'Clock in first.');
  end if;
  if v_record.clock_out is not null then
    perform app.fail('invalid', 'You have already clocked out today.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  update public.attendance_records a
     set clock_out = now(),
         hours_worked = least(round((extract(epoch from now() - a.clock_in) / 3600)::numeric, 2), 9999)
   where a.id = v_record.id
  returning * into v_record;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(p_business_id, 'CLOCK_OUT', 'Attendance', v_record.id,
    'Clocked out after ' || v_record.hours_worked || ' hours');
  return v_record;
end;
$$;

-- Creates a pending payslip for every working staff member for the period.
-- Base pay and transport come from the staff record. Commission is their
-- rate on completed sales they billed in the period (when the home store has
-- commission switched on). Deductions are the store's late penalty times
-- their late arrivals in the period. People who already have a payslip for
-- the period are skipped, so it is safe to run twice.
-- Someone who is not the owner never gets a payslip for themselves this way.
create or replace function public.run_payroll(p_business_id uuid, p_period_start date, p_period_end date)
returns setof public.payslips
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_tz text;
  v_from timestamptz;
  v_to timestamptz;
  v_me uuid;
  v_owner boolean;
  v_count int;
begin
  perform app.require_can(p_business_id, 'payroll');
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start
     or p_period_end - p_period_start > 366 then
    perform app.fail('invalid', 'Choose a pay period.');
  end if;
  select b.timezone into v_tz from public.businesses b where b.id = p_business_id;
  v_from := p_period_start::timestamp at time zone coalesce(v_tz, 'Africa/Lagos');
  v_to := (p_period_end + 1)::timestamp at time zone coalesce(v_tz, 'Africa/Lagos');
  v_me := app.my_staff_id(p_business_id);
  v_owner := app.is_owner(p_business_id);

  perform set_config('app.skip_activity', 'on', true);
  return query
  with created as (
    insert into public.payslips (business_id, staff_id, period_start, period_end, base_salary, commission,
                                 transport_allowance, deductions)
    select s.business_id, s.id, p_period_start, p_period_end, s.monthly_salary,
           case when coalesce(ss.commission_enabled, true) and s.user_id is not null and s.commission_rate > 0 then
             round(coalesce((select sum(sa.total) from public.sales sa
                             where sa.business_id = s.business_id and sa.billed_by_id = s.user_id
                               and sa.status = 'completed' and sa.created_at >= v_from and sa.created_at < v_to), 0)
                   * s.commission_rate / 100, 2)
           else 0 end,
           s.transport_allowance,
           least(s.monthly_salary + s.transport_allowance,
                 coalesce(ss.late_penalty, 0) * (select count(*) from public.attendance_records a
                                                 where a.staff_id = s.id and a.status = 'late'
                                                   and a.work_date between p_period_start and p_period_end))
    from public.staff_members s
    left join public.store_settings ss on ss.store_id = s.store_id
    where s.business_id = p_business_id
      and s.account_status in ('active', 'contract_pending')
      and (s.monthly_salary > 0 or s.commission_rate > 0 or s.transport_allowance > 0)
      and (v_owner or s.id is distinct from v_me)
    on conflict (staff_id, period_start, period_end) do nothing
    returning *)
  select * from created;
  get diagnostics v_count = row_count;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(p_business_id, 'CREATE', 'Payslip', null,
    'Ran payroll for ' || p_period_start || ' to ' || p_period_end || ': ' || v_count || ' payslips',
    jsonb_build_object('payslips', v_count));
end;
$$;

create or replace function public.mark_payslip_paid(p_payslip_id uuid)
returns public.payslips
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_slip public.payslips;
begin
  select * into v_slip from public.payslips p where p.id = p_payslip_id for update;
  if not found or not app.can(v_slip.business_id, 'payroll') then
    perform app.fail('not_found', 'Payslip not found.');
  end if;
  if v_slip.staff_id = app.my_staff_id(v_slip.business_id) and not app.is_owner(v_slip.business_id) then
    perform app.fail('forbidden', 'Someone else has to mark your own payslip as paid.');
  end if;
  if v_slip.status = 'paid' then
    perform app.fail('invalid', 'This payslip is already marked as paid.');
  end if;

  perform set_config('app.skip_activity', 'on', true);
  update public.payslips p set status = 'paid', paid_at = now(), paid_by = v_uid where p.id = v_slip.id
  returning * into v_slip;
  perform set_config('app.skip_activity', 'off', true);

  perform app.log_activity(v_slip.business_id, 'UPDATE', 'Payslip', v_slip.id, 'Marked payslip as paid',
    jsonb_build_object('netPay', v_slip.net_pay));
  return v_slip;
end;
$$;
