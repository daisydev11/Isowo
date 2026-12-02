-- 0016_grants_additions.sql
-- Who may call the functions added after 0013.
--
-- 0013_grants.sql takes every function away from the API roles and hands back
-- a fixed list. That list does not know about later functions, so if you ever
-- run 0013 again, run this file straight after it.

revoke all on function
  public.prepare_email(text, uuid, uuid),
  public.finish_email(uuid, text, text, text, text)
from public, anon, authenticated;

grant execute on function
  public.prepare_email(text, uuid, uuid),
  public.finish_email(uuid, text, text, text, text)
to service_role;

-- Signed-in people may ask for an email; the function decides whether it goes.
grant execute on function public.prepare_email(text, uuid, uuid) to authenticated;
-- finish_email stays with the service role (the send-email Edge Function).
