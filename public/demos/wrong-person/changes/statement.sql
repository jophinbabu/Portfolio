-- One line per flat per month, for the owner's statement.
create view monthly_statement as
  select flat_id, date_trunc('month', paid_on)::date as month,
         sum(amount) as rent
  from rent_payments
  group by 1, 2;

grant select on monthly_statement to authenticated;
