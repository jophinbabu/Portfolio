-- One line per flat per month, for the owner's statement.
-- The view obeys the rules of the person who reads it.
create view monthly_statement with (security_invoker = true) as
  select flat_id, date_trunc('month', paid_on)::date as month,
         sum(amount) as rent
  from rent_payments
  group by 1, 2;

grant select on monthly_statement to authenticated;
