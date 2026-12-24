-- Only the server can write app_metadata.
-- Set the role there when staff join.
create or replace function private.is_office() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'office', false)
  $$;
