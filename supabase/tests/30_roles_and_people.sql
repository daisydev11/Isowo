-- Role limits, payroll, attendance.

-- Attendance: clock in / out. Alpha's store opens at 00:00 with no grace, so any clock-in is late.
do $$
declare a public.attendance_records;
begin
  perform t.login('uc');
  a := public.clock_in(t.id('A'), t.id('A.store'));
  perform t.keep('A.attendance_cashier', a.id);
  perform t.eq('clock_in: late when past opening time plus grace', a.status, 'late');
  perform t.throws('clock_in: only once a day', format('select public.clock_in(%L, %L)', t.id('A'), t.id('A.store')), 'You have already clocked in today.');
  perform t.throws('clock_in: not in a store that does not track attendance (and is not theirs)',
    format('select public.clock_in(%L, %L)', t.id('A'), t.id('A.store2')));
  a := public.clock_out(t.id('A'));
  perform t.ok('clock_out: sets the time and hours', a.clock_out is not null and a.hours_worked >= 0);
  perform t.throws('clock_out: only once', format('select public.clock_out(%L)', t.id('A')), 'You have already clocked out today.');
  perform t.eq('cashier cannot edit their own attendance record',
    t.touched(format('update public.attendance_records set status = ''present'', hours_worked = 12 where id = %L', a.id)), 0::bigint);
  perform t.throws('cashier cannot insert attendance for themselves',
    format('insert into public.attendance_records (business_id, store_id, staff_id, work_date, status) values (%L, %L, %L, ''2020-01-01'', ''present'')',
           t.id('A'), t.id('A.store'), t.id('A.cashier_staff')), '42501');

  perform t.login('us');
  perform t.throws('clock_out: must clock in first', format('select public.clock_out(%L)', t.id('A')), 'Clock in first.');
  perform public.clock_in(t.id('A'), t.id('A.store'));
  perform t.root();
  perform t.eq('clock in and out are in the Activity Log',
    (select count(*) from public.activity_log where business_id = t.id('A') and action in ('CLOCK_IN', 'CLOCK_OUT')), 3::bigint);
end $$;

-- Lateness uses the store's settings: with a generous grace period the same clock-in is on time.
do $$
declare a public.attendance_records;
begin
  perform t.root();
  update public.store_settings set opening_time = '23:59', late_after_minutes = 0 where store_id = t.id('A.store');
  delete from public.attendance_records where staff_id = t.id('A.manager_staff');
  perform t.login('um');
  a := public.clock_in(t.id('A'), t.id('A.store'));
  perform t.eq('clock_in: on time before opening time', a.status, 'present');
  perform t.root();
  update public.store_settings set opening_time = '00:00' where store_id = t.id('A.store');
end $$;

-- Payroll.
do $$
declare v_n int; p public.payslips; v_start date := date_trunc('month', current_date)::date;
        v_end date := (date_trunc('month', current_date) + interval '1 month' - interval '1 day')::date;
begin
  perform t.login('uc');
  perform t.throws('cashier cannot run payroll', format('select public.run_payroll(%L, %L, %L)', t.id('A'), v_start, v_end), 'forbidden');

  perform t.login('um');
  select count(*) into v_n from public.run_payroll(t.id('A'), v_start, v_end);
  perform t.eq('run_payroll (manager): payslips for cashier and staff, not for the manager themselves', v_n, 2);
  select * into p from public.payslips where staff_id = t.id('A.cashier_staff');
  perform t.keep('A.payslip_cashier', p.id);
  perform t.eq('run_payroll: base salary from the staff record', p.base_salary, 95000.00);
  perform t.eq('run_payroll: late penalty deducted (1 late x 500)', p.deductions, 500.00);
  -- Cashier billed completed sales this month: 1,075 + 1,075 + 268.75 (soap) + 1,075 + 1,075 = 4,568.75 at 2%
  perform t.eq('run_payroll: commission = 2% of completed sales they billed (voided and returned sales excluded)', p.commission, 91.38);
  perform t.eq('run_payroll: net pay is worked out by the database', p.net_pay, 95000 + 91.38 + 15000 - 500);
  perform t.throws('nobody can set net pay by hand', format('update public.payslips set net_pay = 1 where id = %L', p.id));
  select count(*) into v_n from public.run_payroll(t.id('A'), v_start, v_end);
  perform t.eq('run_payroll: running it twice creates nothing new', v_n, 0);

  perform t.login('ua');
  select count(*) into v_n from public.run_payroll(t.id('A'), v_start, v_end);
  perform t.eq('run_payroll (owner): adds the manager''s payslip', v_n, 1);
  select * into p from public.payslips where staff_id = t.id('A.manager_staff');
  perform t.keep('A.payslip_manager', p.id);

  perform t.login('um');
  perform t.throws('manager cannot mark their own payslip paid', format('select public.mark_payslip_paid(%L)', t.id('A.payslip_manager')), 'forbidden');
  perform t.eq('manager cannot raise their own payslip directly',
    t.touched(format('update public.payslips set base_salary = 9999999 where id = %L', t.id('A.payslip_manager'))), 0::bigint);
  p := public.mark_payslip_paid(t.id('A.payslip_cashier'));
  perform t.eq('mark_payslip_paid: status paid', p.status, 'paid');
  perform t.ok('mark_payslip_paid: paid_at set', p.paid_at is not null);
end $$;

-- A cashier sees only their own payslips and attendance.
do $$
begin
  perform t.login('uc');
  perform t.eq('cashier sees exactly one payslip: their own',
    (select array_agg(staff_id) from public.payslips), array[t.id('A.cashier_staff')]);
  perform t.eq('cashier cannot read the manager''s payslip by id',
    t.count(format('select 1 from public.payslips where id = %L', t.id('A.payslip_manager'))), 0::bigint);
  perform t.eq('cashier sees only their own attendance',
    (select count(*) from public.attendance_records where staff_id <> t.id('A.cashier_staff')), 0::bigint);
  perform t.eq('cashier sees their own attendance', (select count(*) from public.attendance_records), 1::bigint);
  perform t.eq('cashier sees only their own staff record (no one else''s salary)',
    (select array_agg(id) from public.staff_members), array[t.id('A.cashier_staff')]);
  perform t.throws('cashier cannot create a payslip',
    format('insert into public.payslips (business_id, staff_id, period_start, period_end, base_salary) values (%L, %L, ''2020-01-01'', ''2020-01-31'', 5000000)', t.id('A'), t.id('A.cashier_staff')), '42501');
  perform t.eq('cashier cannot change their payslip',
    t.touched(format('update public.payslips set base_salary = 5000000 where id = %L', t.id('A.payslip_cashier'))), 0::bigint);
  perform t.eq('cashier cannot delete payslips', t.touched('delete from public.payslips'), 0::bigint);
  perform t.eq('get_my_payroll_summary: the cashier''s own figures',
    (public.get_my_payroll_summary(t.id('A')) ->> 'transport_allowance')::numeric, 15000.00);

  perform t.login('us');
  perform t.eq('staff role sees no payslips but their own', (select count(*) from public.payslips where staff_id <> t.id('A.staff_staff')), 0::bigint);
  perform t.login('um');
  perform t.eq('manager (payroll permission) sees every payslip', (select count(*) from public.payslips), 3::bigint);
  perform t.eq('manager (staff permission) sees the team''s attendance', (select count(*) from public.attendance_records), 3::bigint);
end $$;

-- A cashier cannot change settings, roles or their own access.
do $$
begin
  perform t.login('uc');
  perform t.eq('cashier cannot change business details', t.touched(format('update public.businesses set name = ''Hacked'' where id = %L', t.id('A'))), 0::bigint);
  perform t.eq('cashier cannot change business settings', t.touched('update public.business_settings set shop = ''{}'''), 0::bigint);
  perform t.eq('cashier cannot change store settings', t.touched('update public.store_settings set attendance_enabled = false, accepted_methods = ''{cash}'''), 0::bigint);
  perform t.eq('cashier cannot change role permissions', t.touched('update public.role_permissions set allowed = ''{*}'''), 0::bigint);
  perform t.throws('cashier cannot add a role-permission row', format('insert into public.role_permissions (business_id, role, allowed) values (%L, ''cashier'', ''{*}'') on conflict (business_id, role) do update set allowed = excluded.allowed', t.id('A')), '42501');
  perform t.throws('cashier cannot create a custom role', format('insert into public.custom_roles (business_id, name, allowed) values (%L, ''God'', ''{*}'')', t.id('A')), '42501');
  perform t.eq('cashier cannot edit a custom role', t.touched('update public.custom_roles set allowed = ''{*}'''), 0::bigint);
  perform t.eq('cashier cannot promote themselves', t.touched(format('update public.staff_members set role = ''manager'', permissions = ''{*}'', monthly_salary = 9000000 where id = %L', t.id('A.cashier_staff'))), 0::bigint);
  perform t.throws('cashier cannot add staff', format('insert into public.staff_members (business_id, store_id, full_name, email, role) values (%L, %L, ''Mole'', ''mole@x.test'', ''staff'')', t.id('A'), t.id('A.store')), '42501');
  perform t.throws('cashier cannot give themselves another store', format('insert into public.staff_store_access (business_id, staff_id, store_id) values (%L, %L, %L)', t.id('A'), t.id('A.cashier_staff'), t.id('A.store2')), '42501');
  perform t.throws('cashier cannot add a store', format('insert into public.stores (business_id, name) values (%L, ''Rogue'')', t.id('A')), '42501');
  perform t.throws('cashier cannot add a tax rate', format('insert into public.tax_rates (business_id, store_id, name, rate) values (%L, %L, ''Zero'', 0)', t.id('A'), t.id('A.store')), '42501');
  perform t.eq('cashier cannot switch off a tax rate', t.touched('update public.tax_rates set active = false'), 0::bigint);
  perform t.eq('cashier cannot change prices', t.touched('update public.products set selling_price = 1'), 0::bigint);
  perform t.eq('cashier cannot change stock by hand', t.touched('update public.products set quantity = 999'), 0::bigint);
  perform t.throws('cashier cannot adjust stock', format('select public.adjust_stock(%L, 50)', t.id('A.rice')), 'not_found');
  perform t.eq('cashier cannot edit promotions', t.touched('update public.promotions set value = 100'), 0::bigint);
  perform t.eq('cashier sees no expenses', (select count(*) from public.expenses), 0::bigint);
  perform t.eq('cashier sees no Activity Log', (select count(*) from public.activity_log), 0::bigint);
  perform t.eq('cashier sees no capital and assets', (select count(*) from public.capital_assets), 0::bigint);
  perform t.eq('cashier sees no stock audit trail', (select count(*) from public.stock_movements), 0::bigint);
  perform t.eq('cashier cannot see stock in a store they do not work in',
    (select count(*) from public.products where store_id = t.id('A.store2')), 0::bigint);
  perform t.throws('cashier cannot sell from a store they do not work in',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 100)', t.id('A'), t.id('A.store2'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.rice'), 'quantity', 1))), 'forbidden');
  perform t.throws('cashier cannot load sample data', format('select public.load_sample_data(%L)', t.id('A')), 'forbidden');
  perform t.throws('cashier cannot write server-only Activity Log actions',
    format('select public.record_activity(%L, ''DELETE'', ''Sale'')', t.id('A')), 'invalid');
end $$;

-- The staff role (dashboard + new sale only) sees only the sales they billed.
do $$
declare s jsonb;
begin
  perform t.login('us');
  perform t.eq('staff role sees none of the cashier''s sales', (select count(*) from public.sales), 0::bigint);
  s := public.complete_sale(t.id('A'), t.id('A.store'), jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1)), 'cash', 9999);
  perform t.eq('staff role sees the sale they billed', (select count(*) from public.sales), 1::bigint);
  perform t.eq('staff role sees the items of their own sale only', (select count(*) from public.sale_items), 1::bigint);
  perform t.eq('staff role sees no customers list beyond what selling needs is still scoped to the business',
    (select count(*) from public.customers where business_id <> t.id('A')), 0::bigint);
  perform t.ok('staff role can open the dashboard totals',
    (public.get_dashboard_summary(t.id('A'), t.id('A.store'), now() - interval '1 day', now()) ->> 'transactions')::int >= 1);
end $$;

-- A manager is limited too.
do $$
begin
  perform t.login('um');
  perform t.throws('manager cannot make someone a manager', format('update public.staff_members set role = ''manager'' where id = %L', t.id('A.cashier_staff')), 'forbidden');
  perform t.throws('manager cannot hand out a custom permission list', format('update public.staff_members set permissions = ''{*}'' where id = %L', t.id('A.cashier_staff')), 'forbidden');
  perform t.throws('manager cannot edit their own staff record', format('update public.staff_members set monthly_salary = 9000000 where id = %L', t.id('A.manager_staff')), 'forbidden');
  perform t.throws('manager cannot add a manager', format('insert into public.staff_members (business_id, store_id, full_name, email, role) values (%L, %L, ''M2'', ''m2@x.test'', ''manager'')', t.id('A'), t.id('A.store')), 'forbidden');
  perform t.eq('manager cannot change role permissions', t.touched('update public.role_permissions set allowed = ''{*}'''), 0::bigint);
  perform t.eq('manager cannot change settings', t.touched('update public.store_settings set late_penalty = 0'), 0::bigint);
  perform t.eq('manager can update a cashier''s salary', t.touched(format('update public.staff_members set monthly_salary = 96000 where id = %L', t.id('A.cashier_staff'))), 1::bigint);
  perform t.eq('manager sees no Activity Log by default', (select count(*) from public.activity_log), 0::bigint);
  perform t.eq('manager reaches the second store they were given', (select count(*) from public.stores where id = t.id('A.store2') and app.has_store(business_id, id)), 1::bigint);
end $$;

-- Invites: active only after the person accepts with a confirmed email.
do $$
begin
  perform t.login('ua');
  perform t.throws('owner cannot mark an unaccepted invite active',
    'update public.staff_members set account_status = ''active'' where email = ''late@alpha.test''', 'This person has not accepted%');
  perform t.throws('owner cannot attach a login to a staff record by hand',
    format('update public.staff_members set user_id = %L where email = ''late@alpha.test''', t.id('ux')), 'forbidden');
  perform t.login('uu');
  perform t.throws('an unconfirmed email cannot accept an invite', format('select public.accept_staff_invite(%L)', t.id('A')), 'Confirm your email%');
  perform t.eq('an invited but unaccepted person sees nothing', (select count(*) from public.businesses), 0::bigint);
  perform t.login('ux');
  perform t.throws('a stranger cannot accept someone else''s invite', format('select public.accept_staff_invite(%L)', t.id('A')), 'not_found');
end $$;

-- Deactivating someone cuts their access at once.
do $$
begin
  perform t.login('ua');
  update public.staff_members set account_status = 'deactivated' where id = t.id('A.staff_staff');
  perform t.login('us');
  perform t.eq('deactivated staff: no business', (select count(*) from public.businesses), 0::bigint);
  perform t.eq('deactivated staff: no products', (select count(*) from public.products), 0::bigint);
  perform t.eq('deactivated staff: no sales, not even their own', (select count(*) from public.sales), 0::bigint);
  perform t.throws('deactivated staff: cannot sell',
    format('select public.complete_sale(%L, %L, %L, ''cash'', 100)', t.id('A'), t.id('A.store'),
           jsonb_build_array(jsonb_build_object('product_id', t.id('A.delivery'), 'quantity', 1))), 'forbidden');
  perform t.login('ua');
  update public.staff_members set account_status = 'active' where id = t.id('A.staff_staff');
  perform t.root();
  perform t.eq('deactivate and reactivate are logged as ARCHIVE and RESTORE',
    (select count(*) from public.activity_log where resource_id = t.id('A.staff_staff') and action in ('ARCHIVE', 'RESTORE')), 2::bigint);
end $$;
