import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, matchAll, readStatement } from "../src/app/demos/fee-clock/lib/bank.ts";
import { balances, entries, toCsv } from "../src/app/demos/fee-clock/lib/books.ts";
import { TERMS, billed, changeDays, comingUp, credit, day, gross, iso, refundPercent, settled, standing, total, vat, type Placement, type Terms } from "../src/app/demos/fee-clock/lib/fee.ts";
import { FROM, PLACEMENTS, STATEMENT, TO, TODAY } from "../src/app/demos/fee-clock/lib/sample.ts";

const by = (n: number, ps = PLACEMENTS) => ps.find((p) => p.number === n)!;
const at = (n: number, on: string, t = TERMS) => standing(by(n), t, day(on));
const base = (over: Partial<Placement> = {}): Placement => ({ id: "x", number: 900, role: "Role", client: "Client", start: day("2026-10-01"), fee: 100_000_00, payments: [], ...over });
const paidOn = (iso: string): Placement["payments"] => [{ day: day(iso), amount: 105_000_00, charge: 0 }];

test("a fee moves from waiting, to refundable in steps, to safe", () => {
  const p = base({ payments: paidOn("2026-10-10") });
  const s = (on: string) => standing(p, TERMS, day(on));
  assert.equal(billed(s("2026-09-30")), 0);
  assert.equal(s("2026-10-09").due, 100_000_00);
  assert.equal(s("2026-10-10").refundable, 100_000_00);
  assert.equal(s("2026-10-28").refundable, 100_000_00);
  assert.equal(s("2026-10-29").refundable, 50_000_00);
  assert.equal(s("2026-11-26").refundable, 25_000_00);
  assert.equal(s("2026-12-23").refundable, 25_000_00);
  assert.equal(s("2026-12-24").safe, 100_000_00);
});

test("an invoice is late from the day after its due date", () => {
  const p = base();
  assert.equal(standing(p, TERMS, day("2026-10-15")).due, 100_000_00);
  assert.equal(standing(p, TERMS, day("2026-10-16")).overdue, 100_000_00);
});

test("a client who paid late loses the refund, unless the terms say otherwise", () => {
  assert.equal(at(207, "2026-11-16").safe, 96_000_00);
  assert.equal(at(207, "2026-11-16", { ...TERMS, onTimeOnly: false }).refundable, 48_000_00);
  assert.equal(refundPercent(base({ payments: paidOn("2026-10-15") }), TERMS, day("2026-10-20")), 100);
});

test("when a candidate leaves, the refund follows the step of that day", () => {
  const p = base({ payments: paidOn("2026-10-10"), left: day("2026-11-05") });
  const s = standing(p, TERMS, day("2027-03-01"));
  assert.deepEqual([s.safe, s.giveBack], [50_000_00, 50_000_00]);
  const unpaid = base({ left: day("2026-10-05") });
  assert.equal(billed(standing(unpaid, TERMS, day("2026-10-06"))), 0);
});

test("the sample statement: one payment for two invoices, a bank charge, a repeat, money out and a stranger", () => {
  const { lines, unread } = readStatement(STATEMENT);
  assert.deepEqual(unread, []);
  const m = matchAll(lines, PLACEMENTS, TERMS);
  assert.deepEqual(m.map((x) => x.verdict), ["seen", "clear", "check", "out", "none"]);
  assert.deepEqual(m[1].parts.map((x) => [x.id, x.payment.amount]), [["e", 56_700_00], ["f", 44_100_00]]);
  assert.deepEqual([m[2].parts[0].payment.amount, m[2].parts[0].payment.charge], [50_373_75, 26_25]);
  const after = apply(PLACEMENTS, m.flatMap((x) => x.parts));
  assert.equal(standing(by(211, after), TERMS, TODAY).safe, 54_000_00, "paid late, so safe at once");
  assert.equal(standing(by(212, after), TERMS, TODAY).refundable, 42_000_00, "paid on time, so the guarantee holds");
  assert.deepEqual(matchAll(lines, after, TERMS).map((x) => x.verdict), ["seen", "seen", "seen", "out", "none"], "reading it twice records nothing");
});

test("the same line twice in one statement is only counted once", () => {
  const { lines } = readStatement("21/12/2026 SAFFRON HOTELS INV 214 50,400.00\n21/12/2026 SAFFRON HOTELS INV 214 50,400.00");
  assert.deepEqual(matchAll(lines, PLACEMENTS, TERMS).map((x) => x.verdict), ["clear", "seen"]);
});

test("part payments and amounts that do not fit are never recorded alone", () => {
  const one = (l: string) => matchAll(readStatement(l).lines, PLACEMENTS, TERMS)[0];
  assert.equal(one("21/12/2026 SAFFRON HOTELS 20,000.00").verdict, "check");
  assert.equal(one("21/12/2026 SAFFRON HOTELS 90,000.00").verdict, "none");
  assert.equal(one("21/12/2026 REF 55812 50,400.00").verdict, "check", "only the amount fits");
  assert.equal(one("01/12/2026 SAFFRON HOTELS 50,400.00").verdict, "none", "before the invoice exists");
});

test("lines it cannot read are reported", () => {
  const r = readStatement("hello\n31/12/2026, Marsa Pay, AED 1,000.5\n45/45/2026 X 10");
  assert.deepEqual(r.unread, ["hello", "45/45/2026 X 10"]);
  assert.deepEqual(r.lines, [{ day: day("2026-12-31"), text: "Marsa Pay", amount: 1000_50 }]);
});

test("coming up lists the next changes in date order", () => {
  const next = comingUp(PLACEMENTS, TERMS, TODAY);
  assert.deepEqual(next.map((c) => [iso(c.day), c.kind]), [["2026-12-28", "safe"], ["2026-12-29", "late"], ["2027-01-04", "safe"]]);
});

test("csv keeps debits and credits apart and quotes names with commas", () => {
  const csv = toCsv(entries(by(201), TERMS, TODAY), () => "Manager, Harbour", iso);
  assert.match(csv.split("\n")[1], /^2026-09-07,"Manager, Harbour",Invoice INV-201,Clients owe us,75600\.00,$/);
});

test("2,000 random placements: every entry balances, and the books agree with the board", () => {
  let seed = 7;
  const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 2000; i++) {
    const t: Terms = { payDays: [7, 14, 30][rnd(3)], weeks: [6, 12, 24][rnd(3)], refund: [100, 25 + rnd(76), rnd(26)], onTimeOnly: rnd(2) === 0 };
    const p = base({ fee: (1000 + rnd(200_000)) * 100 });
    if (rnd(4)) {
      const first = rnd(3) ? gross(p) : 1 + rnd(gross(p) - 1);
      const d = p.start + rnd(70);
      const charge = rnd(3) ? 0 : Math.min(26_25, first - 1);
      p.payments.push({ day: d, amount: first - charge, charge });
      if (first < gross(p) && rnd(2)) p.payments.push({ day: d + rnd(40), amount: gross(p) - first, charge: 0 });
    }
    if (rnd(3) === 0) p.left = p.start + rnd(200);
    let safe = 0;
    for (const d of [...changeDays(p, t), TO + 200]) {
      const list = entries(p, t, d);
      for (const e of list) assert.equal(e.lines.reduce((s, l) => s + l.amount, 0), 0);
      const b = balances(list);
      const s = standing(p, t, d);
      const near = (x: number, y: number, what: string) => assert.ok(Math.abs(x - y) <= 1, `${what}: ${x} and ${y}`);
      near(-(b["Safe fees"] ?? 0), s.safe, "safe");
      near(-(b["Fees not safe yet"] ?? 0), s.refundable + s.due + s.overdue, "not safe yet");
      near(b["Clients owe us"] ?? 0, Math.max(0, gross(p) - settled(p, d) - credit(p, t, d) - vat(credit(p, t, d))), "owed");
      near(-(b["Owed back to clients"] ?? 0), s.giveBack + vat(s.giveBack), "owed back");
      assert.ok(s.safe >= safe, "safe money never becomes unsafe again");
      safe = s.safe;
      assert.ok(Object.values(s).every((x) => x >= 0));
    }
  }
});

test("the totals on the board add up", () => {
  for (let d = FROM; d <= TO; d += 5) assert.equal(billed(total(PLACEMENTS, TERMS, d)), PLACEMENTS.filter((p) => p.start <= d).reduce((s, p) => s + p.fee, 0));
});
