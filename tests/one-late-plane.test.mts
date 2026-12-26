import assert from "node:assert/strict";
import { test } from "node:test";
import { NOW, badEvening, canBeLate, makeEvening } from "../src/app/demos/one-late-plane/lib/evening.ts";
import { GAP, NOTICE, STAND, STANDS, best, firstFree, outcome, plans, reasons } from "../src/app/demos/one-late-plane/lib/plan.ts";
import type { Case, Move } from "../src/app/demos/one-late-plane/lib/plan.ts";
import { answer, check } from "../src/app/demos/one-late-plane/plan/check.ts";
import { POST } from "../src/app/demos/one-late-plane/plan/route.ts";

const seeds = (n: number, from = 9000) => Array.from({ length: n }, (_, i) => from + i);
function sound(c: Case, moves: Move[]) {
  const o = outcome(c, moves);
  assert.equal(o.slots.length, c.flights.length);
  for (const { n } of STANDS) {
    const here = o.slots.filter((s) => s.stand === n).sort((a, b) => a.on - b.on);
    here.forEach((s, i) => { if (i) assert.ok(s.on >= here[i - 1].off + GAP); });
  }
  for (const m of moves) {
    const f = c.flights.find((x) => x.id === m.id)!;
    assert.ok(STAND[m.to].max >= f.size, "too small"); assert.ok(f.arr >= c.now + NOTICE, "too close");
    assert.equal(m.from, f.stand); assert.notEqual(m.to, m.from);
  }
  assert.equal(new Set(moves.map((m) => m.id)).size, moves.length);
}

test("an evening without delays has no waiting and only stands that fit", () => {
  for (const s of seeds(500)) {
    const flights = makeEvening(s);
    assert.equal(outcome({ flights, late: {}, closed: [], now: NOW }).lost, 0);
    for (const f of flights) assert.ok(STAND[f.stand].max >= f.size);
  }
});
test("every plan keeps planes apart, on stands that fit, and is never worse than the simple ways", () => {
  for (const s of seeds(150)) {
    const c = badEvening(s), b = best(c), f = firstFree(c);
    sound(c, b.moves); sound(c, f.moves);
    assert.ok(b.out.lost <= outcome(c).lost);
    if (f.moves.length <= 3) assert.ok(b.out.lost <= f.out.lost, `seed ${s}`);
  }
});
test("the plans on the screen are sound, different, and start with the best one", () => {
  for (const s of seeds(60)) for (const closed of [[], [1 + (s % 10)]]) {
    const c = { ...badEvening(s), closed }, p = plans(c);
    for (const x of p) { sound(c, x.moves); assert.deepEqual(outcome(c, x.moves), x.out); assert.ok(x.out.lost < outcome(c).lost); }
    if (p.length) assert.equal(p[0].out.lost, best(c).out.lost);
    assert.equal(new Set(p.map((x) => x.moves.map((m) => `${m.id}>${m.to}`).sort().join())).size, p.length);
  }
});
test("trying every change of one or two planes finds nothing better", () => {
  for (const s of seeds(40)) {
    const full = badEvening(s), keep = [1, 3, 4, 7, 9], c = { ...full, flights: full.flights.filter((f) => keep.includes(f.stand)) };
    const single: Move[] = c.flights.filter((f) => f.arr >= c.now + NOTICE).flatMap((f) => STANDS.filter((x) => x.n !== f.stand && x.max >= f.size).map((x) => ({ id: f.id, from: f.stand, to: x.n })));
    let low = outcome(c).lost;
    single.forEach((a, i) => { low = Math.min(low, outcome(c, [a]).lost); for (const b of single.slice(i + 1)) if (a.id !== b.id) low = Math.min(low, outcome(c, [a, b]).lost); });
    assert.equal(best(c, 2).out.lost, low, `seed ${s}`);
  }
});
test("the reasons agree with what really happens", () => {
  for (const s of seeds(100)) {
    const c = badEvening(s), stuck = outcome(c).slots.find((x) => x.wait && x.arr >= NOW + NOTICE);
    if (stuck) for (const r of reasons(c, stuck.id)) if (r.ok) assert.equal(outcome(c, [{ id: stuck.id, from: stuck.stand, to: r.stand }]).slots.find((x) => x.id === stuck.id)!.wait, 0);
  }
});
test("the opening evening shows the problem and a plan that solves it", () => {
  const flights = makeEvening(1260), late = flights.find((f) => f.id === 868)!, c = { flights, late: { 868: 70 }, closed: [], now: NOW };
  assert.ok(canBeLate(late) && late.size === 2);
  assert.ok(outcome(c).held >= 2);
  assert.equal(plans(c)[0].out.waiting, 0);
});
test("the service answers like the screen and refuses wrong input", async () => {
  const c = badEvening(9001), send = (body: string) => POST(new Request("http://localhost/plan", { method: "POST", body }));
  const good = await send(JSON.stringify(c));
  assert.equal(good.status, 200);
  assert.deepEqual(await good.json(), JSON.parse(JSON.stringify(answer(c))));
  assert.equal((await send("{")).status, 400); assert.equal((await send("null")).status, 422); assert.equal((await send(" ".repeat(20001))).status, 413);
  const f = c.flights[0];
  for (const bad of [{ flights: [] }, { flights: [null] }, { flights: [f, f] }, { flights: [{ ...f, size: 2, stand: 7 }] }, { flights: [{ ...f, dep: f.arr }] }, { flights: [f], late: { 5: 10 } }, { flights: [f], closed: [11] }, { flights: [f], now: "x" }]) assert.equal(check(bad).ok, false);
});
