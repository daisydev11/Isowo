-- The public (not signed in) role, function privileges, the sign-in throttle, storage.

-- anon can read and write nothing.
do $$
declare r record; v_ok boolean; v_n bigint;
begin
  for r in select c.relname as tbl, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'v') order by 1 loop
    perform t.anon();
    v_ok := false;
    begin
      execute format('select count(*) from public.%I', r.tbl) into v_n;
      v_ok := false;
    exception when insufficient_privilege then
      v_ok := true;
    end;
    perform t.ok(format('anon cannot read %s', r.tbl), v_ok, 'select returned ' || v_n || ' rows');
    perform t.root();
    perform t.ok(format('anon has no privilege of any kind on %s', r.tbl),
      not (has_table_privilege('anon', format('public.%I', r.tbl), 'select')
        or has_table_privilege('anon', format('public.%I', r.tbl), 'insert')
        or has_table_privilege('anon', format('public.%I', r.tbl), 'update')
        or has_table_privilege('anon', format('public.%I', r.tbl), 'delete')
        or has_table_privilege('anon', format('public.%I', r.tbl), 'truncate')));
  end loop;
end $$;

-- anon can call the two throttle functions and nothing else.
do $$
declare v_extra text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into v_extra
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'execute')
    and p.proname not in ('check_login_allowed', 'record_failed_login');
  perform t.ok('anon can execute only check_login_allowed and record_failed_login', v_extra is null, v_extra);

  select string_agg(p.oid::regprocedure::text, ', ') into v_extra
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app') and has_function_privilege('public', p.oid, 'execute');
  perform t.ok('no function is executable by PUBLIC', v_extra is null, v_extra);

  select string_agg(p.oid::regprocedure::text, ', ') into v_extra
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform t.ok('every SECURITY DEFINER function pins search_path', v_extra is null, v_extra);

  select string_agg(p.oid::regprocedure::text, ', ') into v_extra
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app')
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform t.ok('every function pins search_path', v_extra is null, v_extra);

  -- Internal helpers that must never be reachable by a signed-in client.
  select string_agg(p.oid::regprocedure::text, ', ') into v_extra
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'app' and has_function_privilege('authenticated', p.oid, 'execute')
    and p.proname in ('next_counter', 'log_activity', 'sale_json', 'close_sale', 'change_stock', 'my_staff', 'tool_record_json');
  perform t.ok('internal helpers are not executable by signed-in clients', v_extra is null, v_extra);

  select string_agg(format('%s.%s', c.relname, pol.polname), ', ') into v_extra
  from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'storage')
    and (pg_get_expr(pol.polqual, pol.polrelid) = 'true' or pg_get_expr(pol.polwithcheck, pol.polrelid) = 'true'
         or not (pol.polroles = array[(select oid from pg_roles where rolname = 'authenticated')]));
  perform t.ok('no policy uses "true" and every policy is for signed-in users only', v_extra is null, v_extra);

  select string_agg(c.relname, ', ') into v_extra
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  perform t.ok('every table in public has Row Level Security on', v_extra is null, v_extra);

  perform t.anon();
  perform t.throws('anon cannot create a business', 'select public.create_business_for_new_user(''Ghost Ltd'')', '42501');
  perform t.throws('anon cannot complete a sale', format('select public.complete_sale(%L, %L, ''[]'', ''cash'', 0)', t.id('A'), t.id('A.store')), '42501');
  perform t.throws('anon cannot read a dashboard', format('select public.get_dashboard_summary(%L, %L, now(), now())', t.id('A'), t.id('A.store')), '42501');
  perform t.throws('anon cannot clear login attempts', 'select public.clear_login_attempts()', '42501');
  perform t.throws('anon cannot read storage objects metadata of a business', 'select 1 / (select count(*) from storage.objects)', '22012');
end $$;

-- A signed-in user with no business gets nothing, and cannot make themselves a member.
do $$
begin
  perform t.login('ux');
  perform t.eq('stranger sees no businesses', (select count(*) from public.businesses), 0::bigint);
  perform t.eq('stranger sees their own profile only', (select count(*) from public.profiles), 1::bigint);
  perform t.throws('stranger cannot insert themselves as staff of Alpha',
    format('insert into public.staff_members (business_id, store_id, user_id, full_name, email, role, account_status) values (%L, %L, %L, ''X'', ''xavier@none.test'', ''manager'', ''active'')',
           t.id('A'), t.id('A.store'), t.id('ux')), '42501');
  perform t.throws('stranger cannot insert a business row directly',
    format('insert into public.businesses (name, owner_id) values (''Mine'', %L)', t.id('ux')), '42501');
  perform t.throws('stranger cannot take over a profile', format('update public.profiles set id = %L where id = %L', t.id('ua'), t.id('ux')));
end $$;

-- Sign-in throttle: 5 failures in 15 minutes lock the identifier.
do $$
declare j jsonb; i int;
begin
  perform t.anon();
  j := public.check_login_allowed('Victim@Example.com');
  perform t.eq('login throttle: allowed at first', (j ->> 'allowed')::boolean, true);
  for i in 1..4 loop j := public.record_failed_login('victim@example.com'); end loop;
  perform t.eq('login throttle: still allowed after 4 failures, 1 try left', j ->> 'remaining', '1');
  j := public.record_failed_login(' VICTIM@example.com ');
  perform t.eq('login throttle: locked after 5 failures (case and spaces ignored)', (j ->> 'allowed')::boolean, false);
  perform t.ok('login throttle: says how long to wait', (j ->> 'retry_after_seconds')::int between 1 and 900);
  for i in 1..20 loop j := public.record_failed_login('victim@example.com'); end loop;
  perform t.eq('login throttle: other identifiers are not affected', (public.check_login_allowed('someone-else@example.com') ->> 'allowed')::boolean, true);
  perform t.throws('login throttle: anon cannot read the attempts table', 'select * from public.login_attempts', '42501');
  perform t.root();
  perform t.eq('login throttle: nothing more is stored once locked', (select count(*) from public.login_attempts), 5::bigint);
  perform t.eq('login throttle: the email is stored only as a hash', (select count(*) from public.login_attempts where identifier_hash ilike '%victim%'), 0::bigint);
  update public.login_attempts set created_at = now() - interval '16 minutes';
  perform t.anon();
  perform t.eq('login throttle: the lock lifts after 15 minutes', (public.check_login_allowed('victim@example.com') ->> 'allowed')::boolean, true);
end $$;

-- Failures for a real account show in that business's Activity Log; a successful sign-in clears only your own.
do $$
declare i int;
begin
  perform t.anon();
  for i in 1..5 loop perform public.record_failed_login('chi@alpha.test'); end loop;
  perform public.record_failed_login('bola@beta.test');
  perform t.login('ua');
  perform t.eq('failed log-ins appear in the Activity Log as failed AUTH_ATTEMPT',
    (select count(*) from public.activity_log where action = 'AUTH_ATTEMPT' and status = 'failed' and user_email = 'chi@alpha.test'), 5::bigint);
  perform t.eq('activity summary counts failed entries', (public.get_activity_summary(t.id('A')) ->> 'failed')::int, 5);
  perform t.login('ub');
  perform public.clear_login_attempts();
  perform t.anon();
  perform t.eq('clear_login_attempts: clears the caller''s own failures', (public.check_login_allowed('bola@beta.test') ->> 'remaining')::int, 5);
  perform t.eq('clear_login_attempts: cannot lift someone else''s lock', (public.check_login_allowed('chi@alpha.test') ->> 'allowed')::boolean, false);
end $$;

-- Storage: object paths start with the business id; members only.
do $$
begin
  perform t.root();
  perform t.eq('storage: three private buckets', (select count(*) from storage.buckets where id in ('logos', 'product-images', 'receipts') and not public), 3::bigint);
  perform t.login('ua');
  insert into storage.objects (bucket_id, name) values ('logos', t.id('A') || '/logo.png'), ('product-images', t.id('A') || '/rice.jpg'), ('receipts', t.id('A') || '/diesel.pdf');
  perform t.eq('storage: owner reads their business''s files', (select count(*) from storage.objects), 3::bigint);
  perform t.throws('storage: a file outside a business folder is refused', 'insert into storage.objects (bucket_id, name) values (''logos'', ''loose.png'')', '42501');
  perform t.throws('storage: an unknown bucket is refused', format('insert into storage.objects (bucket_id, name) values (''other'', %L)', t.id('A') || '/x.png'));

  perform t.login('ub');
  perform t.eq('storage: another business sees none of Alpha''s files', (select count(*) from storage.objects), 0::bigint);
  perform t.throws('storage: another business cannot upload into Alpha''s folder',
    format('insert into storage.objects (bucket_id, name) values (''receipts'', %L)', t.id('A') || '/planted.pdf'), '42501');
  perform t.eq('storage: another business cannot delete Alpha''s files', t.touched('delete from storage.objects'), 0::bigint);
  perform t.eq('storage: another business cannot overwrite Alpha''s files', t.touched('update storage.objects set name = name'), 0::bigint);
  insert into storage.objects (bucket_id, name) values ('logos', t.id('B') || '/b.png');
  perform t.throws('storage: cannot move own file into Alpha''s folder',
    format('update storage.objects set name = %L where name = %L', t.id('A') || '/b.png', t.id('B') || '/b.png'), '42501');

  perform t.login('uc');
  perform t.eq('storage: cashier reads the logo and product images, not expense receipts',
    (select array_agg(bucket_id order by bucket_id) from storage.objects), array['logos', 'product-images']);
  perform t.throws('storage: cashier cannot replace the logo',
    format('insert into storage.objects (bucket_id, name) values (''logos'', %L)', t.id('A') || '/new-logo.png'), '42501');
  perform t.anon();
  perform t.eq('storage: anon sees no files', (select count(*) from storage.objects), 0::bigint);
end $$;
