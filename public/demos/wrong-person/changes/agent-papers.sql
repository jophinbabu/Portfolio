-- The agent needs the flat's papers to show a buyer.
create policy "agent reads papers" on documents for select to authenticated
  using (private.sells_flat(flat_id));
