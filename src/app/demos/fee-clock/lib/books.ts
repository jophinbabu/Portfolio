import { changeDays, credit, gross, standing, vat, type Day, type Fils, type Placement, type Terms } from "./fee.ts";

export type Account = "Clients owe us" | "Bank" | "Bank charges" | "Fees not safe yet" | "Safe fees" | "VAT to pay" | "Owed back to clients";
/** Positive is a debit, negative is a credit. The lines of an entry always add up to zero. */
export interface Entry { day: Day; id: string; text: string; lines: { account: Account; amount: Fils }[] }

/** Every event as a balanced entry. Entries are worked out from the events, so they can't be edited by hand. */
export function entries(p: Placement, t: Terms, until: Day): Entry[] {
  const out: Entry[] = [];
  const post = (day: Day, text: string, lines: Entry["lines"]) => out.push({ day, id: p.id, text, lines: lines.filter((l) => l.amount !== 0) });
  let safe = 0;
  let owed = 0;
  /** Takes an amount off what the client owes. Anything beyond that has to go back to them. */
  const clear = (amount: Fils): Entry["lines"] => {
    const open = Math.min(owed, amount);
    owed -= open;
    return [{ account: "Clients owe us", amount: -open }, { account: "Owed back to clients", amount: open - amount }];
  };
  for (const d of changeDays(p, t)) {
    if (d > until) break;
    if (d === p.start) {
      owed = gross(p);
      post(d, `Invoice INV-${p.number}`, [{ account: "Clients owe us", amount: owed }, { account: "Fees not safe yet", amount: -p.fee }, { account: "VAT to pay", amount: -vat(p.fee) }]);
    }
    for (const x of p.payments) if (x.day === d) post(d, x.charge ? "Payment, less a bank charge" : "Payment", [{ account: "Bank", amount: x.amount }, { account: "Bank charges", amount: x.charge }, ...clear(x.amount + x.charge)]);
    if (d === p.left) {
      const c = credit(p, t, d);
      if (c) post(d, "Candidate left, credit note", [{ account: "Fees not safe yet", amount: c }, { account: "VAT to pay", amount: vat(c) }, ...clear(c + vat(c))]);
    }
    const now = standing(p, t, d).safe;
    if (now !== safe) post(d, "Part of the fee becomes safe", [{ account: "Fees not safe yet", amount: now - safe }, { account: "Safe fees", amount: safe - now }]);
    safe = now;
  }
  return out;
}

export function balances(list: Entry[]): Partial<Record<Account, Fils>> {
  const b: Partial<Record<Account, Fils>> = {};
  for (const e of list) for (const l of e.lines) b[l.account] = (b[l.account] ?? 0) + l.amount;
  return b;
}

const cell = (s: string) => (/[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s);
export function toCsv(list: Entry[], label: (id: string) => string, isoDay: (d: Day) => string): string {
  const rows = [...list].sort((a, b) => a.day - b.day).flatMap((e) => e.lines.map((l) => [isoDay(e.day), cell(label(e.id)), cell(e.text), l.account, l.amount > 0 ? (l.amount / 100).toFixed(2) : "", l.amount < 0 ? (-l.amount / 100).toFixed(2) : ""].join(",")));
  return ["Date,Placement,Event,Account,Debit AED,Credit AED", ...rows].join("\n");
}
