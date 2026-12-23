import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, cutPower, decide, everyMoment, finished, quotesSeen, raisePrice, readJournal, REQUEST, restorePower, runFor, start, stepOf, tick, waitingForBuyer, WORLD, type Run } from "../src/app/demos/pull-the-plug/lib/engine.ts";

const once = (run: Run, what = "") => {
  assert.ok(finished(run), `${what} finishes`);
  assert.equal(run.world.orders.length, 1, `${what} one order`);
  assert.equal(run.world.sent.length, 1, `${what} one email`);
  assert.equal(run.world.sent[0].po, run.world.orders[0].po);
  assert.equal(run.world.closed, true);
};
const cut = (run: Run) => restorePower(cutPower(run));

test("a normal run makes one order and one email", () => {
  const { run, did } = runFor(start(true));
  once(run);
  assert.equal(did.length, 16);
  assert.deepEqual(run.world.orders[0], { po: "PO-7741", key: "PR-318/order", supplier: "Al Noor Seals", price: 46_800 });
});

test("one power cut at any moment: still one order and one email", () => {
  const m = everyMoment(true);
  assert.equal(m.length, 15);
  assert.ok(m.every((x) => x.orders === 1 && x.emails === 1));
});

test("two power cuts at every pair of moments", () => {
  for (let a = 0; a <= 16; a++) for (let b = 0; b <= 18; b++) once(runFor(cut(runFor(cut(runFor(start(true), a).run), b).run)).run, `${a}, ${b}`);
});

test("5,000 random runs with up to eight cuts and a price that may change", () => {
  let seed = 11;
  const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 5000; i++) {
    let run = start(true);
    const choice = rnd(2) ? "a" : "b";
    for (let c = rnd(9); c > 0; c--) {
      run = runFor(run, rnd(7), choice).run;
      if (rnd(4) === 0 && !run.world.orders.length) run = raisePrice(run, choice);
      run = cut(run);
    }
    run = runFor(run, Infinity, choice).run;
    once(run, `run ${i}`);
    const { approval } = readJournal(run.journal);
    assert.equal(run.world.orders[0].price, approval!.price, "the order is for the price the buyer approved");
  }
});

test("without a journal a cut after the order buys twice", () => {
  const m = everyMoment(false);
  assert.deepEqual(m.map((x) => [x.did, x.orders, x.emails]), [
    ["read the request", 1, 1], ["read the quotes", 1, 1], ["compared them", 1, 1], ["took the answer", 1, 1], ["placed the order", 2, 1], ["sent the email", 2, 2],
  ]);
});

test("an approval covers one price: a change before the order means asking again", () => {
  let run = runFor(start(true), 8).run;
  assert.equal(stepOf(run), "order");
  run = raisePrice(run, "a");
  run = tick(run).run;
  assert.equal(stepOf(run), "quotes");
  while (!waitingForBuyer(run)) run = tick(run).run;
  assert.equal(quotesSeen(run)!.find((q) => q.id === "a")!.price, 49_600);
  assert.equal(run.world.orders.length, 0);
  run = runFor(decide(run, "b")).run;
  once(run);
  assert.equal(run.world.orders[0].supplier, "Gulf Parts");
});

test("a price change after the plan is written does not change the approved amount", () => {
  let run = runFor(start(true), 9).run;
  run = runFor(cut(raisePrice(run, "a"))).run;
  once(run);
  assert.equal(run.world.orders[0].price, 46_800);
});

test("the agent never decides for the buyer", () => {
  let run = start(true);
  while (!waitingForBuyer(run)) run = tick(run).run;
  assert.equal(stepOf(run), "decide");
  assert.equal(stepOf(cut(run)), "decide");
  assert.ok(waitingForBuyer(cut(run)));
  assert.equal(run.world.orders.length, 0);
});

test("after a cut between sending and noting, the agent finds the email in Sent", () => {
  const before = runFor(start(true), 13);
  assert.equal(before.did.at(-1), "sent the email");
  const t = tick(cut(before.run));
  assert.equal(t.did, "looked in Sent");
  assert.match(t.said, /will not send again/);
});

test("quotes without a warranty are left out, and the overspend is shown", () => {
  const c = compare(WORLD.quotes, REQUEST.budget);
  assert.deepEqual(c.usable.map((q) => [q.supplier, q.over]), [["Al Noor Seals", 1800], ["Gulf Parts", 0]]);
  assert.deepEqual(c.left.map((q) => q.supplier), ["Delta Pumps"]);
});
