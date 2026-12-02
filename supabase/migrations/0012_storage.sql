-- 0012_storage.sql
-- Private buckets. Every object lives under "<business_id>/...", and the
-- first folder of the path decides who may touch it.
--   logos/<business_id>/logo.png
--   product-images/<business_id>/<product_id>.jpg
--   receipts/<business_id>/<expense_id>.pdf
-- Private means there are no public URLs: the app asks for a signed URL
-- (supabase.storage.from(bucket).createSignedUrl) when it shows a file.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('logos', 'logos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('product-images', 'product-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('receipts', 'receipts', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The business a storage path belongs to (null when the first folder is not a uuid).
create or replace function app.object_business(p_name text)
returns uuid
language sql
immutable
set search_path = pg_catalog, app
as $$
  select app.try_uuid(split_part(p_name, '/', 1));
$$;

-- May the caller read / write objects of this bucket for this business?
create or replace function app.can_read_object(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select position('/' in p_name) > 1 and case p_bucket
    when 'logos' then app.is_member(app.object_business(p_name))
    when 'product-images' then app.can_any(app.object_business(p_name), 'inventory', 'new-sale', 'transactions')
    when 'receipts' then app.can(app.object_business(p_name), 'expenses')
    else false end;
$$;

create or replace function app.can_write_object(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, app, pg_temp
as $$
  select position('/' in p_name) > 1 and case p_bucket
    when 'logos' then app.can(app.object_business(p_name), 'settings')
    when 'product-images' then app.can(app.object_business(p_name), 'inventory')
    when 'receipts' then app.can(app.object_business(p_name), 'expenses')
    else false end;
$$;

drop policy if exists isowo_objects_select on storage.objects;
create policy isowo_objects_select on storage.objects for select to authenticated
  using (bucket_id in ('logos', 'product-images', 'receipts') and app.can_read_object(bucket_id, name));

drop policy if exists isowo_objects_insert on storage.objects;
create policy isowo_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('logos', 'product-images', 'receipts') and app.can_write_object(bucket_id, name));

drop policy if exists isowo_objects_update on storage.objects;
create policy isowo_objects_update on storage.objects for update to authenticated
  using (bucket_id in ('logos', 'product-images', 'receipts') and app.can_write_object(bucket_id, name))
  with check (bucket_id in ('logos', 'product-images', 'receipts') and app.can_write_object(bucket_id, name));

drop policy if exists isowo_objects_delete on storage.objects;
create policy isowo_objects_delete on storage.objects for delete to authenticated
  using (bucket_id in ('logos', 'product-images', 'receipts') and app.can_write_object(bucket_id, name));
