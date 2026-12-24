import type { PersonId } from "./house.ts";

export type Change = {
  id: string;
  /** What somebody asked for. */
  ask: string;
  /** What went wrong, for a reader who never saw SQL. */
  story: string;
  /** Why the fix works. */
  fix: string;
  /** Who to look at first when the change is chosen. */
  show: PersonId;
};

/** The six changes on the page. The SQL is in public/demos/wrong-person/changes. */
export const CHANGES: Change[] = [
  {
    id: "agent-papers",
    ask: "Sara needs the flat's papers to show a buyer",
    story: "Sara can now open the owner's passport and the tenancy contract. She only needed the deed.",
    fix: "The rule now names the one kind of paper an agent may open.",
    show: "sara",
  },
  {
    id: "rent-history",
    ask: "Tenants want to see their rent history",
    story: "Daniel has moved out. He can now see what Priya pays for the flat he left.",
    fix: "The rule now checks the day he left as well as the day he moved in.",
    show: "daniel",
  },
  {
    id: "job-done",
    ask: "Imran wants to add his arrival time to a job",
    story: "Imran can now change the price of a job after it was agreed, and move the job to another flat.",
    fix: "He may write to the arrival time only. A row rule cannot protect a single column, a grant can.",
    show: "imran",
  },
  {
    id: "office-role",
    ask: "New office staff should get access by themselves",
    story: "Anyone can write \"office\" into their own profile. Daniel did, and the whole building opened.",
    fix: "The role is read from the part of the login that only the server can write.",
    show: "daniel",
  },
  {
    id: "statement",
    ask: "Owners want one line of rent per month",
    story: "The new monthly list ignores every rule. Priya can read the rent of all eight flats.",
    fix: "One setting makes the list obey the rules of the person who reads it.",
    show: "priya",
  },
  {
    id: "repair-photos",
    ask: "Show photos of each repair",
    story: "The photos are open to people who are not even logged in. They can delete them too.",
    fix: "The new table gets its own rule, and one grant instead of a grant for everything.",
    show: "nobody",
  },
];

export type Small = { id: string; what: string; sql?: string };

const helper = (name: string, args: string, body: string) => `create or replace function private.${name}(${args}) returns boolean
  language sql stable security definer set search_path = '' as $$ ${body} $$;`;

/** Twelve ways to get one rule wrong. The first six are the changes above. */
export const TWELVE: Small[] = [
  { id: "agent-papers", what: "Agent opens the passport, not only the deed" },
  { id: "rent-history", what: "Rent list forgets the day a tenant left" },
  { id: "job-done", what: "Repair company can change its own price" },
  { id: "office-role", what: "Office access is read from the profile" },
  { id: "statement", what: "Monthly list ignores the rules" },
  { id: "repair-photos", what: "New table has no rules at all" },
  {
    id: "old-listing",
    what: "Agent keeps access after the listing ends",
    sql: helper("sells_flat", "flat int", "select exists (select 1 from public.listings l where l.flat_id = flat and l.agent_id = auth.uid())"),
  },
  {
    id: "any-paper",
    what: "Tenant opens every paper filed since moving in",
    sql: `alter policy "read documents" on documents using (
      private.owns_flat(flat_id) or private.rented_flat_on(flat_id, dated)
      or (kind = 'deed' and private.sells_flat(flat_id)) or (select private.is_office()));`,
  },
  {
    id: "all-jobs",
    what: "Repair company sees the other company's jobs",
    sql: `${helper("fixes_flat", "flat int", "select exists (select 1 from public.repair_jobs j where j.flat_id = flat and j.company_id = auth.uid())")}
      grant execute on function private.fixes_flat(int) to authenticated;
      create policy "company reads the flat" on repair_jobs for select to authenticated using (private.fixes_flat(flat_id));`,
  },
  {
    id: "new-messages",
    what: "Messages forget the day a tenant left",
    sql: `create policy "tenant reads the chat" on messages for select to authenticated using (
      exists (select 1 from tenancies t where t.flat_id = messages.flat_id and t.tenant_id = (select auth.uid()) and messages.sent_on >= t.starts_on));`,
  },
  {
    id: "own-rent",
    what: "Tenant can lower the rent in the contract",
    sql: `create policy "tenant edits" on tenancies for update to authenticated using (tenant_id = (select auth.uid()));
      grant update on tenancies to authenticated;`,
  },
  {
    id: "whole-tower",
    what: "Owner of one flat sees the whole tower",
    sql: helper("owns_flat", "flat int", "select exists (select 1 from public.flats mine join public.flats f using (building) where f.id = flat and mine.owner_id = auth.uid())"),
  },
];

/** How many mistakes are noticed when you check as these people? */
export function caught(noticed: Record<string, PersonId[]>, people: PersonId[]) {
  return TWELVE.filter((m) => (noticed[m.id] ?? []).some((p) => people.includes(p))).length;
}

/** The best two people to check as, for these twelve mistakes. */
export function bestPairs(noticed: Record<string, PersonId[]>, ids: PersonId[]) {
  let top = 0;
  let pairs: [PersonId, PersonId][] = [];
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    const n = caught(noticed, [a, b]);
    if (n > top) { top = n; pairs = []; }
    if (n === top) pairs.push([a, b]);
  }));
  return { top, pairs };
}
