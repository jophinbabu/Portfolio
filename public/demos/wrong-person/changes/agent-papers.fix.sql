-- The agent needs the title deed to show a buyer.
create policy "agent reads papers" on documents for select to authenticated
  using (kind = 'deed' and private.sells_flat(flat_id));
