-- One building, eight flats, and the papers that belong to them.
create table flats (
  id int primary key,                          -- the flat number, 1203
  building text not null,
  owner_id uuid not null references auth.users
);
create table tenancies (
  id int primary key,
  flat_id int not null references flats,
  tenant_id uuid not null references auth.users,
  starts_on date not null,
  ends_on date not null,
  rent_per_month int not null
);
create table listings (                        -- the agent's permission to sell a flat
  id int primary key,
  flat_id int not null references flats,
  agent_id uuid not null references auth.users,
  ends_on date not null
);
create table documents (
  id int primary key,
  flat_id int not null references flats,
  kind text not null check (kind in ('deed', 'passport', 'contract')),
  title text not null,
  dated date not null
);
create table rent_payments (
  id int primary key,
  flat_id int not null references flats,
  paid_on date not null,
  amount int not null
);
create table repair_jobs (
  id int primary key,
  flat_id int not null references flats,
  company_id uuid not null references auth.users,
  opened_on date not null,
  title text not null,
  status text not null default 'open',
  done_note text,
  price int not null
);
create table messages (
  id int primary key,
  flat_id int not null references flats,
  sent_on date not null,
  sender text not null,
  body text not null
);

-- Questions the rules need to ask. They live in a schema the API does not expose.
create schema private;
grant usage on schema private to authenticated;

create function private.is_office() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'office', false) $$;

create function private.owns_flat(flat int) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.flats f
        where f.id = flat and f.owner_id = auth.uid()) $$;

create function private.rented_flat_on(flat int, day date) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.tenancies t
        where t.flat_id = flat and t.tenant_id = auth.uid()
          and day between t.starts_on and t.ends_on) $$;

create function private.sells_flat(flat int) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.listings l
        where l.flat_id = flat and l.agent_id = auth.uid()
          and l.ends_on >= current_date) $$;

revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- The rules.
alter table flats enable row level security;
alter table tenancies enable row level security;
alter table listings enable row level security;
alter table documents enable row level security;
alter table rent_payments enable row level security;
alter table repair_jobs enable row level security;
alter table messages enable row level security;

create policy "read flats" on flats for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_office()));

create policy "read tenancies" on tenancies for select to authenticated
  using (tenant_id = (select auth.uid()) or private.owns_flat(flat_id) or (select private.is_office()));

create policy "read listings" on listings for select to authenticated
  using (agent_id = (select auth.uid()) or private.owns_flat(flat_id) or (select private.is_office()));

create policy "read documents" on documents for select to authenticated
  using (
    private.owns_flat(flat_id)
    or (kind = 'contract' and private.rented_flat_on(flat_id, dated))
    or (kind = 'deed' and private.sells_flat(flat_id))
    or (select private.is_office())
  );

create policy "read rent" on rent_payments for select to authenticated
  using (
    private.owns_flat(flat_id)
    or private.rented_flat_on(flat_id, paid_on)
    or (select private.is_office())
  );

create policy "read repairs" on repair_jobs for select to authenticated
  using (
    private.owns_flat(flat_id)
    or private.rented_flat_on(flat_id, opened_on)
    or company_id = (select auth.uid())
    or (select private.is_office())
  );

create policy "company closes its own job" on repair_jobs for update to authenticated
  using (company_id = (select auth.uid()))
  with check (company_id = (select auth.uid()));

create policy "read messages" on messages for select to authenticated
  using (
    private.owns_flat(flat_id)
    or private.rented_flat_on(flat_id, sent_on)
    or (select private.is_office())
  );

-- What the API may touch at all. Prices are changed on the server, never from the app.
grant select on flats, tenancies, listings, documents, rent_payments, repair_jobs, messages to authenticated;
grant update (status, done_note) on repair_jobs to authenticated;
