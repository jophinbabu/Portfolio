import assert from "node:assert/strict";
import { test } from "node:test";
import { BUGS } from "../src/app/demos/plant-a-bug/lib/bugs.ts";
import { clock, priceDay, quote, reduce, rows, START, toFils, type Bug, type State } from "../src/app/demos/plant-a-bug/lib/fund.ts";
import { code, MISSING, SCRIPTS, type Script } from "../src/app/demos/plant-a-bug/lib/scripts.ts";

/** Runs a script against the rules without a browser. The page itself runs the same scripts by clicking the real screen. */
function run(script: Script, bug: Bug): boolean {
  let s: State = START;
  let now = clock("2027-01-13T10:30");
  for (const step of script.steps) {
    if (step.do === "clock") now = clock(step.value);
    else if (step.do === "select") s = reduce(s, { do: step.label === "Client" ? "client" : "fund", value: step.value });
    else if (step.do === "fill") s = reduce(s, { do: "amount", value: step.value });
    else if (step.do === "click") for (let i = 0; i < (step.times ?? 1); i++) s = reduce(s, { do: "buy", now, bug });
    else if (step.do === "row" && rows(s, now, bug)[step.label] !== step.value) return false;
    else if (step.do === "message" && (s.message?.text ?? "") !== step.value) return false;
  }
  return true;
}
const caughtBy = (bug: Bug, scripts: Script[]) => scripts.filter((t) => !run(t, bug)).map((t) => t.id);

test("every script passes on the app without bugs", () => assert.deepEqual(caughtBy(null, [...SCRIPTS, MISSING]), []));

test("the first six scripts catch nine of ten bugs", () => {
  assert.deepEqual(BUGS.map((b) => [b.id, caughtBy(b.id, SCRIPTS)]), [
    ["risk", [3]], ["vat", [1, 4]], ["units", [2]], ["fee-cash", [4]], ["last-fils", [4]], ["twice", [5]], ["cutoff", [6]], ["weekend", [6]], ["decimals", [2]], ["smallest", []],
  ]);
});

test("the missing script catches the last one", () => assert.deepEqual(caughtBy("smallest", [...SCRIPTS, MISSING]), [7]));

test("every script earns its place: each one is the only one to catch some bug", () => {
  for (const t of [...SCRIPTS.slice(1), MISSING]) assert.ok(BUGS.some((b) => { const c = caughtBy(b.id, [...SCRIPTS, MISSING]); return c.length === 1 && c[0] === t.id; }), t.name);
});

test("price days around the weekend", () => {
  const on = (iso: string) => priceDay(clock(iso), null);
  assert.equal(on("2027-01-13T13:59"), "Wed 13 Jan");
  assert.equal(on("2027-01-13T14:00"), "Thu 14 Jan");
  assert.equal(on("2027-01-15T13:59"), "Fri 15 Jan");
  assert.equal(on("2027-01-15T14:00"), "Mon 18 Jan");
  assert.equal(on("2027-01-16T09:00"), "Mon 18 Jan");
  assert.equal(on("2027-01-17T23:00"), "Mon 18 Jan");
});

test("no amount ever gives away units, and the parts add up", () => {
  const now = clock("2027-01-13T10:30");
  for (let a = 100_000; a < 2_000_000; a += 997) for (const fund of ["sukuk", "mixed", "tech"]) {
    const q = quote({ ...START, fund, amount: `${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}` }, now, null);
    assert.equal(q.amount, a);
    assert.equal(q.total, q.amount + q.fee + q.vat);
    assert.ok(Math.round(q.units * 10_000) * q.fund.price <= a * 10_000);
  }
});

test("amounts are read strictly", () => assert.deepEqual(["1,000", "1000.5", "10.005", "-5", "abc", ""].map(toFils), [100_000, 100_050, 0, 0, 0, 0]));

test("steps print as Playwright code", () => {
  assert.equal(code({ do: "click", name: "Buy", times: 2 }), 'await page.getByRole("button", { name: "Buy" }).dblclick()');
  assert.equal(code({ do: "row", label: "Fee", value: "AED 15.05" }), 'await expect(row("Fee")).toHaveText("AED 15.05")');
});
