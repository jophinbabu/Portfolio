import assert from "node:assert/strict";
import { test } from "node:test";
import { dice, score, tally, trip } from "../src/app/demos/between-the-dots/lib/fleet.ts";
import { inZone, judge, settle, topSpeed, zone } from "../src/app/demos/between-the-dots/lib/rule.ts";
import { between, choose, NONE, pieces, truth, type Sample } from "../src/app/demos/between-the-dots/lib/trip.ts";
import { CASES, drive, LIMIT, RULE, TOWN, Van, ZONE } from "../src/app/demos/between-the-dots/lib/world.ts";

const five = { metres: 5, kmh: 5 };
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const seeds = (n: number, from = 5000) => Array.from({ length: n }, (_, i) => trip(from + i));

test("every second that is not sent stays within the margin, in place and in speed", () => {
  for (const { raw } of seeds(400)) for (const m of [five, { metres: 2, kmh: 9 }, { metres: 12, kmh: 3 }]) {
    for (const p of pieces(raw, choose(raw, m), m)) for (const s of raw.filter((r) => r.t >= p.a.t && r.t <= p.b.t)) {
      const l = between(p.a, p.b, s.t);
      assert.ok(Math.hypot(l.x - s.x, l.y - s.y) <= m.metres + 1e-9 && Math.abs(l.v - s.v) <= m.kmh + 1e-9);
    }
  }
});

test("a straight drive at one speed needs two dots, and no margin keeps every second", () => {
  const raw: Sample[] = Array.from({ length: 30 }, (_, t) => ({ t, x: t * 10, y: 0, v: 36 }));
  assert.deepEqual(choose(raw, five), [0, 29]);
  assert.equal(choose(raw, NONE).length, 30);
});

test("a yes or a no is never wrong, on 6,000 random drives and three margins", () => {
  for (const e of [2, 5, 10]) for (const { raw, rule } of seeds(2000, e * 10000)) {
    const m = { metres: e, kmh: e }, said = judge(pieces(raw, choose(raw, m), m), rule).verdict;
    if (said !== "unsure") assert.equal(said, judge(truth(raw), rule).verdict);
  }
});

test("asking again always ends with the right answer, and never asks for more than was recorded", () => {
  for (const { raw, rule } of seeds(1500, 70000)) {
    const kept = choose(raw, five), steps = settle(raw, kept, five, rule), end = steps[steps.length - 1];
    assert.equal(end.finding.verdict, judge(truth(raw), rule).verdict);
    const extra = steps.flatMap((s) => s.extra);
    assert.equal(new Set([...kept, ...extra]).size, kept.length + extra.length);
    assert.ok(kept.length + extra.length <= raw.length);
  }
});

test("the real drive never leaves the tube, also after asking again", () => {
  for (const { raw, rule } of seeds(400, 90000)) for (const { line } of settle(raw, choose(raw, five), five, rule)) {
    near(line[0].a.t, raw[0].t); near(line[line.length - 1].b.t, raw[raw.length - 1].t);
    line.forEach((p, i) => {
      if (i) near(p.a.t, line[i - 1].b.t);
      for (const t of [p.a.t, (p.a.t + p.b.t) / 2, p.b.t]) {
        const k = Math.min(raw.length - 2, Math.floor(t + 1e-9)), real = between(raw[k], raw[k + 1], t), l = between(p.a, p.b, t);
        assert.ok(Math.hypot(l.x - real.x, l.y - real.y) <= p.margin.metres + 1e-6 && Math.abs(l.v - real.v) <= p.margin.kmh + 1e-6);
      }
    });
  }
});

test("the top speed is always between the least and the most that the page shows", () => {
  for (const { raw, rule } of seeds(800, 120000)) {
    const top = topSpeed(pieces(raw, choose(raw, five), five), rule.zone), real = topSpeed(truth(raw), rule.zone)!;
    assert.ok(top && real.most <= top.most + 1e-6 && real.most >= top.least - 1e-6);
  }
});

test("a zone works in either direction, and a drive beside it does not count", () => {
  const box: [number, number][] = [[0, 0], [100, 0], [100, 20], [0, 20]];
  const past = (y: number): Sample[] => [{ t: 0, x: -50, y, v: 60 }, { t: 9, x: 150, y, v: 60 }];
  for (const corners of [box, [...box].reverse()]) {
    const rule = { zone: zone(corners), limit: 40 };
    assert.equal(judge(truth(past(10)), rule).verdict, "yes");
    assert.equal(judge(truth(past(25)), rule).verdict, "no");
    assert.equal(judge([{ a: past(25)[0], b: past(25)[1], margin: five }], rule).verdict, "unsure");
    const [[from, to]] = inZone(truth(past(10)), rule.zone, 0);
    near(from, 2.25); near(to, 6.75);
  }
});

test("exactly at the limit is not speeding", () => {
  const at = (v: number): Sample[] => [{ t: 0, x: -200, y: 0, v }, { t: 60, x: 200, y: 0, v }], rule = { zone: zone([[-50, -9], [50, -9], [50, 9], [-50, 9]]), limit: 40 };
  assert.equal(judge(truth(at(40)), rule).verdict, "no");
  assert.equal(judge(truth(at(40.01)), rule).verdict, "yes");
});

test("the three vans tell the story that the page tells", () => {
  const read = (id: string) => {
    const raw = drive(TOWN, CASES.find((c) => c.id === id)!.wishes), kept = choose(raw, five), steps = settle(raw, kept, five, RULE);
    return [judge(pieces(raw, kept, NONE), RULE).verdict, steps[0].finding.verdict, steps[steps.length - 1].finding.verdict, judge(truth(raw), RULE).verdict, steps.reduce((n, s) => n + s.extra.length, 0)];
  };
  assert.deepEqual(read("braked"), ["yes", "unsure", "no", "no", 3]);
  assert.deepEqual(read("burst"), ["no", "unsure", "yes", "yes", 4]);
  assert.deepEqual(read("fast"), ["yes", "yes", "yes", "yes", 0]);
  assert.equal(LIMIT, 40); assert.equal(ZONE.edges.length, 4);
});

test("the van notes one dot each second and always reaches the end", () => {
  const van = new Van(TOWN, 45);
  while (!van.done) van.step(van.v * 3.6 > 14 ? -2.4 : 0);
  van.samples.forEach((s, i) => near(s.t, i));
  assert.ok(van.samples.length < 200);
});

test("the 2,000 drives give the numbers shown on the page, the same every time", () => {
  assert.equal(dice(7)(), dice(7)());
  const all = tally(Array.from({ length: 2000 }, (_, i) => score(trip(i + 1), five)));
  assert.deepEqual([all.blamed, all.missed, all.unsure, all.wrong, all.wrongAfter], [110, 38, 1311, 0, 0]);
  assert.ok((all.sent + all.extra) / all.raw < 0.34);
});
