-- Test helpers. Every assertion prints one line: "PASS: name" or "FAIL: name".

create schema t;
grant usage on schema t to public;

create table t.ids (key text primary key, id uuid not null);
create table t.snap (tbl text primary key, row_data jsonb not null);
grant all on t.ids, t.snap to public;

create function t.id(p_key text) returns uuid language sql stable as $$
  select id from t.ids where key = p_key $$;

create function t.keep(p_key text, p_id uuid) returns void language sql as $$
  insert into t.ids values (p_key, p_id) on conflict (key) do update set id = excluded.id $$;

-- Become a signed-in API user for the rest of this transaction.
create function t.login(p_key text) returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', (select id::text from t.ids where key = p_key), true);
  perform set_config('role', 'authenticated', true);
end $$;

-- Become the public (not signed in) API user.
create function t.anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
end $$;

-- Back to the superuser, to inspect the result of a step.
create function t.root() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

create function t.ok(p_name text, p_condition boolean, p_note text default null) returns void language plpgsql as $$
begin
  if p_condition is true then
    raise notice 'PASS: %', p_name;
  else
    raise notice 'FAIL: %', p_name || coalesce(' -- ' || p_note, '');
  end if;
end $$;

create function t.eq(p_name text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  perform t.ok(p_name, p_got is not distinct from p_want, 'got ' || coalesce(p_got::text, 'null') || ', wanted ' || coalesce(p_want::text, 'null'));
end $$;

-- Runs a statement that must fail. Optionally the error message or DETAIL
-- must match a pattern. Whatever the statement did is rolled back.
create function t.throws(p_name text, p_sql text, p_like text default null) returns void language plpgsql as $$
declare
  v_msg text; v_detail text; v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_msg = message_text, v_detail = pg_exception_detail, v_state = returned_sqlstate;
    if p_like is null or v_msg ilike p_like or v_detail ilike p_like or v_state = p_like then
      raise notice 'PASS: %', p_name;
    else
      raise notice 'FAIL: % -- wrong error: [%] % (%)', p_name, v_state, v_msg, v_detail;
    end if;
    return;
  end;
  raise notice 'FAIL: % -- the statement succeeded', p_name;
end $$;

-- Number of rows a query returns / a write touches.
create function t.count(p_sql text) returns bigint language plpgsql as $$
declare v bigint;
begin
  execute 'select count(*) from (' || p_sql || ') q' into v;
  return v;
end $$;

create function t.touched(p_sql text) returns bigint language plpgsql as $$
declare v bigint;
begin
  execute p_sql;
  get diagnostics v = row_count;
  return v;
end $$;
