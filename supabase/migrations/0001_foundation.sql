-- 0001_foundation.sql
-- Private schema for helpers, shared trigger functions, error helper.
-- Everything in schema "app" is internal: it is not exposed through the API.

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- Raise an error the service layer can map to its ServiceError codes.
-- The machine-readable code travels in DETAIL; MESSAGE is safe to show to the user.
create or replace function app.fail(p_code text, p_message text)
returns void
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception using
    message = p_message,
    detail = p_code,
    errcode = case when p_code in ('forbidden', 'unauthenticated') then '42501' else 'P0001' end;
end;
$$;

create or replace function app.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Text to uuid without raising, for storage object paths.
create or replace function app.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
set search_path = pg_catalog
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- True when the statement comes straight from an API client (not from inside
-- one of our SECURITY DEFINER functions, which run as the function owner).
create or replace function app.is_client_call()
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select current_user in ('authenticated', 'anon');
$$;

create or replace function app.round2(p numeric)
returns numeric
language sql
immutable
set search_path = pg_catalog
as $$
  select round(coalesce(p, 0), 2);
$$;
