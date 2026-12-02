-- 0011_login_attempts.sql
-- App-level sign-in throttle, on top of Supabase Auth's own rate limits.
--
-- How the app uses it:
--   1. Before calling supabase.auth.signInWithPassword: check_login_allowed(identifier).
--   2. When sign-in fails: record_failed_login(identifier).
--   3. When sign-in succeeds: clear_login_attempts() (signed in, no argument).
--
-- Limits of this guard, stated plainly: the browser talks to Supabase Auth
-- directly, so someone who skips the app and calls the Auth API is not slowed
-- by this table. It protects the sign-in form; Supabase Auth rate limits and
-- CAPTCHA protect the API. To enforce it for every caller, move sign-in
-- behind an Edge Function that calls these functions with the service role.
--
-- The identifier (email or phone) is stored only as a SHA-256 hash.
-- The answers never reveal whether an account exists.

create or replace function app.login_identifier_hash(p_identifier text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select encode(sha256(convert_to('isowo:' || lower(regexp_replace(btrim(coalesce(p_identifier, '')), '\s+', '', 'g')), 'UTF8')), 'hex');
$$;

-- 5 failures inside 15 minutes lock the identifier until 15 minutes after the last failure.
create or replace function public.check_login_allowed(p_identifier text)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  c_max constant int := 5;
  c_window constant interval := interval '15 minutes';
  v_hash text;
  v_count int;
  v_last timestamptz;
begin
  if p_identifier is null or length(btrim(p_identifier)) < 3 or length(p_identifier) > 320 then
    return jsonb_build_object('allowed', true, 'remaining', c_max, 'retry_after_seconds', 0);
  end if;
  v_hash := app.login_identifier_hash(p_identifier);
  select count(*), max(a.created_at) into v_count, v_last
  from public.login_attempts a
  where a.identifier_hash = v_hash and a.created_at > now() - c_window;
  if v_count >= c_max then
    return jsonb_build_object('allowed', false, 'remaining', 0,
      'retry_after_seconds', greatest(1, ceil(extract(epoch from (v_last + c_window - now())))::int));
  end if;
  return jsonb_build_object('allowed', true, 'remaining', c_max - v_count, 'retry_after_seconds', 0);
end;
$$;

-- Records one failed attempt and returns the new state. Once the identifier
-- is locked nothing more is stored, so the table cannot be flooded through
-- one identifier and the lock does not extend itself forever.
create or replace function public.record_failed_login(p_identifier text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_state jsonb;
  v_hash text;
  v_user uuid;
  b record;
begin
  if p_identifier is null or length(btrim(p_identifier)) < 3 or length(p_identifier) > 320 then
    return jsonb_build_object('allowed', true, 'remaining', 5, 'retry_after_seconds', 0);
  end if;
  v_hash := app.login_identifier_hash(p_identifier);
  -- One at a time per identifier, so parallel requests cannot overshoot the limit.
  perform pg_advisory_xact_lock(hashtextextended(v_hash, 0));
  v_state := public.check_login_allowed(p_identifier);
  if not (v_state ->> 'allowed')::boolean then
    return v_state;
  end if;
  insert into public.login_attempts (identifier_hash) values (v_hash);

  -- Show the failure in the Activity Log of the businesses that person belongs to.
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_identifier)) limit 1;
  if v_user is not null then
    for b in select s.business_id, s.full_name, s.email from public.staff_members s
             where s.user_id = v_user and s.account_status = 'active' loop
      insert into public.activity_log (business_id, user_id, user_name, user_email, action, status, resource_type, summary)
      values (b.business_id, v_user, b.full_name, b.email, 'AUTH_ATTEMPT', 'failed', 'Session', 'Failed log-in');
    end loop;
  end if;

  -- Housekeeping: drop rows nobody will look at again.
  delete from public.login_attempts a where a.created_at < now() - interval '1 day';
  return public.check_login_allowed(p_identifier);
end;
$$;

-- Called after a successful sign-in. Clears the failures for the caller's own
-- email and phone only, so nobody can lift a lock on someone else's account.
create or replace function public.clear_login_attempts()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := app.require_user();
  v_email text;
  v_phone text;
begin
  select u.email, u.phone into v_email, v_phone from auth.users u where u.id = v_uid;
  delete from public.login_attempts a
  where a.identifier_hash in (app.login_identifier_hash(v_email), app.login_identifier_hash(v_phone),
                              app.login_identifier_hash('+' || v_phone));
end;
$$;
