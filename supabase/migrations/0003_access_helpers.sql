-- 0003_access_helpers.sql
-- Who is the caller, and what may they do. Used by every policy and function.
-- SECURITY DEFINER so they can read staff_members without recursing into its
-- own policies. Each one only ever answers about the caller (auth.uid()).

-- The caller's ACTIVE membership row in a business, if any.
create or replace function app.my_staff(p_business_id uuid)
returns public.staff_members
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select s.*
  from public.staff_members s
  where s.business_id = p_business_id
    and s.user_id = auth.uid()
    and s.account_status = 'active'
  limit 1;
$$;

create or replace function app.is_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.staff_members s
    where s.business_id = p_business_id and s.user_id = auth.uid() and s.account_status = 'active');
$$;

create or replace function app.is_owner(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.staff_members s
    where s.business_id = p_business_id and s.user_id = auth.uid()
      and s.account_status = 'active' and s.role = 'owner');
$$;

create or replace function app.my_staff_id(p_business_id uuid)
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select s.id from public.staff_members s
  where s.business_id = p_business_id and s.user_id = auth.uid() and s.account_status = 'active'
  limit 1;
$$;

-- The permission ids the caller holds in a business.
-- Order: owner gets everything; a per-person list wins over a custom role,
-- which wins over the built-in role's list.
create or replace function app.my_allowed(p_business_id uuid)
returns text[]
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select case
    when s.role = 'owner' then array['*']
    when s.permissions is not null then s.permissions
    when s.custom_role_id is not null then
      coalesce((select c.allowed from public.custom_roles c
                where c.id = s.custom_role_id and c.business_id = s.business_id), '{}')
    else
      coalesce((select r.allowed from public.role_permissions r
                where r.business_id = s.business_id and r.role = s.role), '{}')
  end
  from public.staff_members s
  where s.business_id = p_business_id and s.user_id = auth.uid() and s.account_status = 'active'
  limit 1;
$$;

create or replace function app.can(p_business_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select coalesce(
    (select a @> array['*'] or p_permission = any (a) from app.my_allowed(p_business_id) a),
    false);
$$;

create or replace function app.can_any(p_business_id uuid, variadic p_permissions text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select coalesce(
    (select a @> array['*'] or a && p_permissions from app.my_allowed(p_business_id) a),
    false);
$$;

-- May the caller work in this store? Owners and all_stores staff: every store.
-- Everyone else: their home store plus any extra stores granted to them.
create or replace function app.has_store(p_business_id uuid, p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.staff_members s
    where s.business_id = p_business_id
      and s.user_id = auth.uid()
      and s.account_status = 'active'
      and exists (select 1 from public.stores st where st.id = p_store_id and st.business_id = p_business_id)
      and (s.role = 'owner' or s.all_stores or s.store_id = p_store_id
           or exists (select 1 from public.staff_store_access a
                      where a.staff_id = s.id and a.store_id = p_store_id)));
$$;

-- Guards used at the top of the RPC functions.
create or replace function app.require_user()
returns uuid
language plpgsql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform app.fail('unauthenticated', 'You are signed out. Log in to continue.');
  end if;
  return v_uid;
end;
$$;

create or replace function app.require_can(p_business_id uuid, variadic p_permissions text[])
returns void
language plpgsql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  perform app.require_user();
  if p_business_id is null or not app.can_any(p_business_id, variadic p_permissions) then
    perform app.fail('forbidden', 'You do not have permission to do that.');
  end if;
end;
$$;

create or replace function app.require_store(p_business_id uuid, p_store_id uuid)
returns void
language plpgsql
stable
set search_path = pg_catalog, public, app, pg_temp
as $$
begin
  perform app.require_user();
  if p_business_id is null or p_store_id is null or not app.has_store(p_business_id, p_store_id) then
    perform app.fail('forbidden', 'That store is not available to you.');
  end if;
end;
$$;

-- Next value of a per-business running number. The row lock makes numbers
-- sequential and gap-free: a rolled-back transaction gives its number back.
create or replace function app.next_counter(p_business_id uuid, p_key text)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_value bigint;
begin
  insert into public.business_counters as c (business_id, key, value)
  values (p_business_id, p_key, 1)
  on conflict (business_id, key) do update set value = c.value + 1
  returning c.value into v_value;
  return v_value;
end;
$$;

-- Internal: append an Activity Log entry for the caller.
create or replace function app.log_activity(
  p_business_id uuid, p_action text, p_resource_type text, p_resource_id uuid,
  p_summary text, p_details jsonb default null, p_status text default 'success')
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_email text;
begin
  if p_business_id is null or not exists (select 1 from public.businesses b where b.id = p_business_id) then
    return;
  end if;
  if v_uid is not null then
    -- Name from the staff record (set by the business), email from Supabase
    -- Auth: neither can be edited by the person being logged.
    select s.full_name into v_name
    from public.staff_members s where s.business_id = p_business_id and s.user_id = v_uid limit 1;
    select coalesce(u.email, u.phone) into v_email from auth.users u where u.id = v_uid;
    if v_name is null then
      select nullif(p.full_name, '') into v_name from public.profiles p where p.id = v_uid;
    end if;
  end if;
  insert into public.activity_log (business_id, user_id, user_name, user_email, action, status,
                                   resource_type, resource_id, summary, details)
  values (p_business_id, v_uid, coalesce(v_name, 'System'), coalesce(v_email, ''), p_action,
          coalesce(p_status, 'success'), p_resource_type, p_resource_id, left(p_summary, 500), p_details);
end;
$$;
