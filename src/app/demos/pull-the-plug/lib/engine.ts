/**
 * A small agent that buys one spare part, built so that it can lose power at any moment.
 * Three things exist: the outside world (ERP, mail, quotes), the journal on disk, and the agent's memory.
 * A power cut wipes the memory. The other two survive.
 */
export type StepId = "request" | "quotes" | "compare" | "decide" | "order" | "email" | "close";
export const STEPS: { id: StepId; name: string }[] = [
  { id: "request", name: "Read the purchase request" },
  { id: "quotes", name: "Read the three quotes" },
  { id: "compare", name: "Compare them with the budget" },
  { id: "decide", name: "Ask the buyer to decide" },
  { id: "order", name: "Create the order in the ERP" },
  { id: "email", name: "Email the supplier" },
  { id: "close", name: "Close the purchase request" },
];

export const REQUEST = { id: "PR-318", item: "Pump seal kit for Line 2", budget: 45_000 };

export interface Quote { id: string; supplier: string; price: number; days: number; warranty: string | null }
export interface Order { po: string; key: string | null; supplier: string; price: number }
export interface Mail { to: string; po: string }
export interface World { quotes: Quote[]; orders: Order[]; sent: Mail[]; closed: boolean }

export const WORLD: World = {
  quotes: [
    { id: "a", supplier: "Al Noor Seals", price: 46_800, days: 4, warranty: "12 months" },
    { id: "b", supplier: "Gulf Parts", price: 43_900, days: 14, warranty: "12 months" },
    { id: "c", supplier: "Delta Pumps", price: 41_200, days: 6, warranty: null },
  ],
  orders: [],
  sent: [],
  closed: false,
};

export interface Approval { quote: string; price: number }
export interface Entry {
  step: StepId;
  /** plan: about to act. done: the step is finished. void: something changed, earlier steps no longer count. */
  kind: "plan" | "asked" | "approved" | "done" | "void";
  who: "Agent" | "Buyer";
  text: string;
  allowed: string;
  proof: string;
  quotes?: Quote[];
  approval?: Approval;
  po?: string;
}

export interface Memory {
  /** Result of an action that is not in the journal yet. */
  result?: string;
  /** In this life the agent knows the email has not gone out. */
  notSent?: boolean;
  /** Only used without a journal, where everything lives in memory. */
  step?: number;
  quotes?: Quote[];
  approval?: Approval;
  po?: string;
}

export interface Run { safe: boolean; world: World; journal: Entry[]; memory: Memory | null }
export interface Tick { run: Run; did: string; said: string }

export const start = (safe: boolean, world: World = WORLD): Run => ({ safe, world, journal: [], memory: {} });
export const cutPower = (run: Run): Run => ({ ...run, memory: null });
export const restorePower = (run: Run): Run => ({ ...run, memory: {} });

export const money = (n: number): string => `SAR\u00a0${n.toLocaleString("en-US")}`;
const quoteBy = (qs: Quote[], id: string): Quote => qs.find((q) => q.id === id)!;
const KEY = `${REQUEST.id}/order`;

/** What the journal says, read from the top. Nothing else is trusted after a restart. */
export function readJournal(journal: Entry[]) {
  const done = new Set<StepId>();
  const plans = new Set<StepId>();
  let asked = false;
  let quotes: Quote[] | undefined;
  let approval: Approval | undefined;
  let po: string | undefined;
  for (const e of journal) {
    if (e.kind === "void") {
      for (const s of ["quotes", "compare", "decide"] as const) done.delete(s);
      asked = false;
      approval = undefined;
      continue;
    }
    if (e.kind === "done") done.add(e.step);
    if (e.kind === "plan") plans.add(e.step);
    if (e.kind === "asked") asked = true;
    quotes = e.quotes ?? quotes;
    approval = e.approval ?? approval;
    po = e.po ?? po;
  }
  return { done, plans, asked, quotes, approval, po };
}

export function stepOf(run: Run): StepId | null {
  if (!run.safe) return STEPS[run.memory?.step ?? 0]?.id ?? null;
  const { done } = readJournal(run.journal);
  return STEPS.find((s) => !done.has(s.id))?.id ?? null;
}
export const finished = (run: Run): boolean => stepOf(run) === null;
export function waitingForBuyer(run: Run): boolean {
  if (stepOf(run) !== "decide") return false;
  if (!run.safe) return !run.memory?.approval;
  const j = readJournal(run.journal);
  return j.asked && !j.approval;
}
export const quotesSeen = (run: Run): Quote[] | undefined => (run.safe ? readJournal(run.journal).quotes : run.memory?.quotes);

/** Quotes a buyer can pick from, and why the others are out. */
export function compare(quotes: Quote[], budget: number) {
  const usable = quotes.filter((q) => q.warranty).sort((a, b) => a.days - b.days);
  return { usable: usable.map((q) => ({ ...q, over: Math.max(0, q.price - budget) })), left: quotes.filter((q) => !q.warranty) };
}

/** The buyer's answer. It covers one supplier at the price the buyer saw. */
export function decide(run: Run, quote: string): Run {
  const q = quoteBy(quotesSeen(run)!, quote);
  const approval = { quote, price: q.price };
  if (!run.safe) return { ...run, memory: { ...run.memory, approval } };
  return write(run, { step: "decide", kind: "approved", who: "Buyer", text: `Approved ${q.supplier} at ${money(q.price)}`, allowed: "Buyer for Line 2", proof: `Quote ${q.id.toUpperCase()}`, approval });
}

/** The supplier changes the price while the agent is working. */
export function raisePrice(run: Run, quote: string): Run {
  return { ...run, world: { ...run.world, quotes: run.world.quotes.map((q) => (q.id === quote ? { ...q, price: Math.round((q.price * 1.06) / 100) * 100 } : q)) } };
}

const write = (run: Run, e: Entry): Run => ({ ...run, journal: [...run.journal, e] });

/** The ERP. The same key twice gives back the first order. Without a key every call is a new order. */
function createOrder(world: World, key: string | null, supplier: string, price: number): { world: World; po: string; existed: boolean } {
  const old = key === null ? undefined : world.orders.find((o) => o.key === key);
  if (old) return { world, po: old.po, existed: true };
  const po = `PO-${7741 + world.orders.length}`;
  return { world: { ...world, orders: [...world.orders, { po, key, supplier, price }] }, po, existed: false };
}

/** One smallest action. The power can go between any two of them. */
export function tick(run: Run): Tick {
  return run.safe ? tickSafe(run) : tickPlain(run);
}

function tickSafe(run: Run): Tick {
  const mem = run.memory!;
  const j = readJournal(run.journal);
  const step = stepOf(run)!;
  const say = (r: Run, did: string, said: string): Tick => ({ run: r, did, said });
  const note = (e: Omit<Entry, "who" | "step">, did: string, said: string, memory: Memory = {}): Tick => say({ ...write(run, { step, who: "Agent", ...e }), memory }, did, said);
  const hold = (memory: Memory, did: string, said: string, world = run.world): Tick => say({ ...run, world, memory: { ...mem, ...memory } }, did, said);

  switch (step) {
    case "request":
      if (!mem.result) return hold({ result: REQUEST.id }, "read the request", `Reading ${REQUEST.id}: ${REQUEST.item}, budget ${money(REQUEST.budget)}.`);
      return note({ kind: "done", text: `Read ${REQUEST.id}, ${REQUEST.item}`, allowed: "Read: purchase requests", proof: REQUEST.id }, "noted the request", "Written in the journal.");
    case "quotes":
      if (!mem.quotes) return hold({ quotes: run.world.quotes }, "read the quotes", "Reading the quotes. Reading changes nothing, so it is safe to repeat.");
      return note({ kind: "done", text: "Read 3 quotes", allowed: "Read: supplier quotes", proof: mem.quotes.map((q) => money(q.price)).join(", "), quotes: mem.quotes }, "noted the quotes", "Written in the journal, with the prices.");
    case "compare": {
      if (!mem.result) return hold({ result: "compared" }, "compared them", "Checking price, delivery and warranty against the request.");
      const { left } = compare(j.quotes!, REQUEST.budget);
      return note({ kind: "done", text: `Compared the quotes, left out ${left.map((q) => q.supplier).join(", ")}`, allowed: "Purchasing policy", proof: "No warranty in the quote" }, "noted the comparison", "Written in the journal.");
    }
    case "decide":
      if (!j.asked) return note({ kind: "asked", text: "Asked the buyer to choose", allowed: "Rule: people choose suppliers", proof: "Comparison" }, "asked the buyer", "This choice is not the agent's to make. It waits for the buyer.");
      return note({ kind: "done", text: "Took the buyer's answer", allowed: "Buyer's approval", proof: `${quoteBy(j.quotes!, j.approval!.quote).supplier}, ${money(j.approval!.price)}` }, "noted the answer", "The approval is in the journal: this supplier, at this price.");
    case "order": {
      const { quote, price } = j.approval!;
      const { supplier, price: priceNow } = quoteBy(run.world.quotes, quote);
      if (!j.plans.has("order")) {
        if (priceNow !== price) return note({ kind: "void", text: `Stopped: ${supplier} now asks ${money(priceNow)}, not ${money(price)}`, allowed: "Approval covers one price", proof: "New quote" }, "noticed the new price", `The approval was for ${money(price)}. The price is now ${money(priceNow)}, so the agent must ask again.`);
        return note({ kind: "plan", text: `About to order from ${supplier} for ${money(price)}`, allowed: "Buyer's approval", proof: `Key ${KEY}` }, "wrote down the plan to order", "The plan and its key go in the journal first, before the ERP is called.");
      }
      if (!mem.result) {
        const r = createOrder(run.world, KEY, supplier, price);
        return hold({ result: r.po }, "placed the order", r.existed ? `The ERP already has ${r.po} under this key. No second order.` : `The ERP created ${r.po}. This is the dangerous second: it happened, but it is not written down yet.`, r.world);
      }
      return note({ kind: "done", text: `Created ${mem.result} with ${supplier}`, allowed: "Write: ERP orders", proof: `Key ${KEY}`, po: mem.result }, "noted the order number", `${mem.result} is in the journal.`);
    }
    case "email": {
      const { supplier } = quoteBy(run.world.quotes, j.approval!.quote);
      const po = j.po!;
      if (!j.plans.has("email")) return note({ kind: "plan", text: `About to email ${supplier}`, allowed: "Rule: confirm every order", proof: po }, "wrote down the plan to email", "The plan goes in the journal first.", { notSent: true });
      if (mem.result) return note({ kind: "done", text: `Emailed ${po} to ${supplier}`, allowed: "Rule: confirm every order", proof: mem.result }, "noted the email", "Written in the journal.");
      if (!mem.notSent) {
        const found = run.world.sent.some((m) => m.po === po);
        return hold(found ? { result: "Found in Sent" } : { notSent: true }, "looked in Sent", found ? `Email has no key, so the agent looked in Sent. ${po} is there. It will not send again.` : `Email has no key, so the agent looked in Sent. ${po} is not there, so it is safe to send.`);
      }
      return hold({ result: "Sent" }, "sent the email", `Sent ${po} to ${supplier}.`, { ...run.world, sent: [...run.world.sent, { to: supplier, po }] });
    }
    case "close":
      if (!mem.result) return hold({ result: "closed" }, "closed the request", "Setting the request to closed. Closing it twice changes nothing.", { ...run.world, closed: true });
      return note({ kind: "done", text: `Closed ${REQUEST.id}`, allowed: "Write: purchase requests", proof: j.po! }, "noted the end", "Finished. One request, one order, one email.");
  }
}

/** The same work with no journal. After a power cut it can only start again from the top. */
function tickPlain(run: Run): Tick {
  const mem = run.memory!;
  const at = mem.step ?? 0;
  const go = (did: string, said: string, memory: Memory = {}, world = run.world): Tick => ({ run: { ...run, world, memory: { ...mem, ...memory, step: at + 1 } }, did, said });
  switch (STEPS[at].id) {
    case "request": return go("read the request", `Reading ${REQUEST.id}: ${REQUEST.item}.`);
    case "quotes": return go("read the quotes", "Reading the quotes.", { quotes: run.world.quotes });
    case "compare": return go("compared them", "Checking price, delivery and warranty.");
    case "decide": return go("took the answer", "The buyer has answered. Only the agent's memory knows.");
    case "order": {
      const { quote, price } = mem.approval!;
      const { supplier } = quoteBy(run.world.quotes, quote);
      const r = createOrder(run.world, null, supplier, price);
      return go("placed the order", r.world.orders.length > 1 ? `The ERP created ${r.po}. The agent does not know it ordered before.` : `The ERP created ${r.po}.`, { po: r.po }, r.world);
    }
    case "email": {
      const { supplier } = quoteBy(run.world.quotes, mem.approval!.quote);
      return go("sent the email", `Sent ${mem.po} to ${supplier}.`, {}, { ...run.world, sent: [...run.world.sent, { to: supplier, po: mem.po! }] });
    }
    case "close": return go("closed the request", "Finished.", {}, { ...run.world, closed: true });
  }
}

export interface Trace { run: Run; did: string[] }
/** Runs until the end or until this many actions. The buyer always answers the same way. */
export function runFor(from: Run, actions = Infinity, choice = "a"): Trace {
  let run = from;
  const did: string[] = [];
  while (did.length < actions && !finished(run)) {
    if (waitingForBuyer(run)) run = decide(run, choice);
    const t = tick(run);
    run = t.run;
    did.push(t.did);
  }
  return { run, did };
}

export interface Moment { after: number; did: string; orders: number; emails: number }
/** Cuts the power once after every action, starts again, and counts what the outside world got. */
export function everyMoment(safe: boolean): Moment[] {
  const all = runFor(start(safe)).did;
  return all.slice(0, -1).map((did, i) => {
    const end = runFor(restorePower(cutPower(runFor(start(safe), i + 1).run))).run.world;
    return { after: i + 1, did, orders: end.orders.length, emails: end.sent.length };
  });
}
