-- Tenants asked for their rent history.
-- Only the days they lived there.
drop policy "read rent" on rent_payments;

create policy "read rent" on rent_payments for select to authenticated
  using (
    private.owns_flat(flat_id)
    or exists (
      select 1 from tenancies t
      where t.flat_id = rent_payments.flat_id
        and t.tenant_id = (select auth.uid())
        and rent_payments.paid_on between t.starts_on and t.ends_on
    )
    or (select private.is_office())
  );
