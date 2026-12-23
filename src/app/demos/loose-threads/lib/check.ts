import { key, type Cell, type FileId, type Key, type Room } from "./room.ts";

/** Hands out cells and remembers every one it was asked for. The links on the page come from this list, so nobody has to write them by hand. */
export class Reader {
  readonly seen = new Map<Key, Cell>();
  private room: Room;
  constructor(room: Room) { this.room = room; }
  rows(file: FileId) { return this.room[file].rows; }
  private get(file: FileId, row: string, column: string): Cell {
    const k = key(file, row, column), value = this.room[file].rows.find((r) => r.id === row)!.cells[column];
    this.seen.set(k, value);
    return value;
  }
  number(file: FileId, row: string, column: string) { return Number(this.get(file, row, column)); }
  text(file: FileId, row: string, column: string) { return String(this.get(file, row, column)); }
}

export type Step = { text: string; value: string };
/** `finding` is the true sentence. It repeats the seller's words when the claim holds. */
export type Answer = { holds: boolean; finding: string; steps: Step[]; note?: string };
export type ClaimId = "growth" | "stay" | "biggest" | "locked" | "profit" | "score";
export type Claim = { id: ClaimId; says: string; check: (r: Reader) => Answer };

export const money = (thousands: number) => (Math.abs(thousands) >= 1000 ? `AED ${(thousands / 1000).toFixed(1)} million` : `AED ${thousands},000`);
export const percent = (share: number, digits = 0) => `${(share * 100).toFixed(digits)}%`;
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const none = (says: string): Answer => ({ holds: false, finding: "There are no sales to check", steps: [{ text: says, value: "No answer" }] });

/** Sales of one year, added up by the owner of the hotels. */
function byOwner(r: Reader, year: string) {
  const owners = new Map<string, { sales: number; hotels: string[] }>();
  for (const h of r.rows("sales")) {
    const sales = r.number("sales", h.id, year), owner = r.text("contracts", h.id, "owner");
    const o = owners.get(owner) ?? { sales: 0, hotels: [] };
    if (sales > 0) { o.sales += sales; o.hotels.push(h.name); }
    owners.set(owner, o);
  }
  return owners;
}

export const CLAIMS: Claim[] = [
  {
    id: "growth", says: "Sales grew 14% a year",
    check(r) {
      const total = (year: string) => sum(r.rows("sales").map((h) => r.number("sales", h.id, year)));
      const from = total("2024"), to = total("2026");
      if (!from) return none(this.says);
      const rate = Math.sqrt(to / from) - 1, shown = Math.round(rate * 100);
      return {
        holds: shown === 14, finding: shown < 0 ? `Sales fell ${-shown}% a year` : `Sales grew ${shown}% a year`,
        steps: [{ text: "All hotels in 2024", value: money(from) }, { text: "All hotels in 2026", value: money(to) }, { text: "Growth each year, over 2 years", value: percent(rate, 1) }],
      };
    },
  },
  {
    id: "stay", says: "9 in 10 customers stay",
    check(r) {
      const were = r.rows("sales").filter((h) => r.number("sales", h.id, "2025") > 0);
      const left = were.filter((h) => r.number("sales", h.id, "2026") === 0);
      if (!were.length) return none(this.says);
      const rate = 1 - left.length / were.length;
      return {
        holds: rate >= 0.9, finding: rate >= 0.9 ? this.says : `${percent(rate)} of customers stay`,
        steps: [{ text: "Hotels that paid in 2025", value: `${were.length}` }, { text: left.length ? `Gone in 2026: ${list(left.map((h) => h.name))}` : "Gone in 2026", value: `${left.length}` }, { text: "Stayed", value: percent(rate, 1) }],
      };
    },
  },
  {
    id: "biggest", says: "No customer is above 10% of sales",
    check(r) {
      const owners = byOwner(r, "2026"), all = sum([...owners.values()].map((o) => o.sales));
      if (!all) return none(this.says);
      const [name, top] = [...owners].sort((a, b) => b[1].sales - a[1].sales)[0];
      const share = top.sales / all, holds = share <= 0.1;
      return {
        holds, finding: holds ? this.says : `${name} is ${percent(share)} of sales`,
        steps: [{ text: list(top.hotels), value: money(top.sales) }, { text: "All sales in 2026", value: money(all) }, { text: `Share of ${name}`, value: percent(share, 1) }],
        note: holds || top.hotels.length < 2 ? undefined : `The sales file shows ${top.hotels.length} small customers. The contracts show one owner.`,
      };
    },
  },
  {
    id: "locked", says: "Most sales are locked in past 2028",
    check(r) {
      let all = 0, long = 0, free = 0;
      const leavers = new Set<string>();
      for (const h of r.rows("sales")) {
        const sales = r.number("sales", h.id, "2026");
        all += sales;
        if (r.number("contracts", h.id, "ends") <= 2028) continue;
        long += sales;
        if (r.text("contracts", h.id, "exit") === "Can leave") { free += sales; if (sales > 0) leavers.add(r.text("contracts", h.id, "owner")); }
      }
      if (!all) return none(this.says);
      const share = (long - free) / all, holds = share > 0.5;
      return {
        holds, finding: holds ? this.says : `Only ${percent(share)} is locked in past 2028`,
        steps: [{ text: "Contracts that end after 2028", value: money(long) }, { text: "Of these, can leave if the company is sold", value: money(free) }, { text: "Really locked in", value: percent(share, 1) }],
        note: leavers.size ? `${list([...leavers])} can walk away on the day you buy the company.` : undefined,
      };
    },
  },
  {
    id: "profit", says: "Profit is AED 10.8 million",
    check(r) {
      const at = (row: string, year = "2026") => r.number("profit", row, year);
      const before = at("sales") - at("wages") - at("energy") - at("linen") - at("rent");
      const repairs = ["2024", "2025", "2026"].map((y) => at("boiler", y)), every = repairs.every((v) => v > 0);
      const real = before - (every ? repairs[2] : 0), text = `Profit is ${money(real)}`;
      return {
        holds: text === this.says, finding: text,
        steps: [{ text: "Sales less running costs", value: money(before) }, { text: every ? "Boiler repair, paid in all 3 years" : "Boiler repair, not paid every year", value: every ? money(repairs[2]) : "Left out" }, { text: "Profit", value: money(real) }],
        note: every ? "A cost that comes back every year is not a one-off." : undefined,
      };
    },
  },
  {
    id: "score", says: "Hotels give us an NPS of 38",
    check(r) {
      const answers = r.rows("survey").map((h) => ({ ...h, score: r.number("survey", h.id, "score") }));
      const fans = answers.filter((a) => a.score >= 9), unhappy = answers.filter((a) => a.score <= 6);
      const nps = Math.round(((fans.length - unhappy.length) / answers.length) * 100);
      const owners = new Set(unhappy.map((a) => r.text("contracts", a.id, "owner")));
      const text = `Hotels give us an NPS of ${nps}`;
      return {
        holds: text === this.says, finding: text,
        steps: [{ text: "Score 9 or 10", value: `${fans.length} of ${answers.length}` }, { text: "Score 6 or less", value: `${unhappy.length} of ${answers.length}` }, { text: "Difference, the Net Promoter Score", value: `${nps}` }],
        note: unhappy.length > 1 && owners.size === 1 ? `All ${unhappy.length} unhappy hotels belong to ${[...owners][0]}.` : undefined,
      };
    },
  },
];
export const claim = (id: ClaimId) => CLAIMS.find((c) => c.id === id)!;

/** A short code for the evidence. It changes when any cell behind the answer changes, and only then. */
export function code(id: ClaimId, seen: Map<Key, Cell>): string {
  let h = 0x811c9dc5;
  for (const ch of `${id}|${[...seen].map(([k, v]) => `${k}=${v}`).sort().join("|")}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
export type Checked = Answer & { id: ClaimId; cells: Key[]; code: string };
export function run(room: Room, id: ClaimId): Checked {
  const r = new Reader(room), answer = claim(id).check(r);
  return { ...answer, id, cells: [...r.seen.keys()], code: code(id, r.seen) };
}

/** An owner that shows up as a problem in at least two different files. */
export function meeting(room: Room): { owner: string; facts: string[] } | null {
  const r = new Reader(room), owners = byOwner(r, "2026"), all = sum([...owners.values()].map((o) => o.sales));
  let best: { owner: string; facts: string[] } | null = null;
  for (const [owner, o] of owners) {
    if (!o.hotels.length) continue;
    const rows = r.rows("contracts").filter((h) => r.text("contracts", h.id, "owner") === owner);
    const scores = r.rows("survey").filter((h) => rows.some((x) => x.id === h.id)).map((h) => r.number("survey", h.id, "score"));
    const facts = [
      o.sales / all > 0.1 && `It is ${percent(o.sales / all)} of sales.`,
      rows.every((h) => r.text("contracts", h.id, "exit") === "Can leave") && "It can leave if the company is sold.",
      scores.length > 0 && scores.every((s) => s <= 6) && (scores.length > 1 ? `All ${scores.length} of its hotels are unhappy.` : "Its hotel is unhappy."),
    ].filter((f): f is string => Boolean(f));
    if (facts.length > 1 && facts.length > (best?.facts.length ?? 0)) best = { owner, facts };
  }
  return best;
}

/** The same total should appear in both files. Returns the years where it does not. */
export function disagree(room: Room): { year: string; files: [number, number] }[] {
  const r = new Reader(room);
  return ["2024", "2025", "2026"].map((year) => ({ year, files: [sum(r.rows("sales").map((h) => r.number("sales", h.id, year))), r.number("profit", "sales", year)] as [number, number] })).filter((d) => d.files[0] !== d.files[1]);
}
