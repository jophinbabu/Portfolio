-- New staff pick their team when they sign up.
-- Read the role from there.
create or replace function private.is_office() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'office', false)
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role' = 'office', false)
  $$;
