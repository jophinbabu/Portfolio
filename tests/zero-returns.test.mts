import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CLOSE, HOURS, OPEN, SENT, STORY, WANTED, clock, customers, dice, hourOf, shareBy } from "../src/app/demos/zero-returns/lib/day.ts";
import type { Shape } from "../src/app/demos/zero-returns/lib/day.ts";
import { JUICES, MISSED, TAKEN, juiceAt } from "../src/app/demos/zero-returns/lib/juice.ts";
import { DAYS, FIRST, believe, guess, range, run, total, trial } from "../src/app/demos/zero-returns/lib/plan.ts";
import { PYTHON } from "../src/app/demos/zero-returns/lib/python.ts";

const page = readFileSync(new URL("../src/app/demos/zero-returns/page.tsx", import.meta.url), "utf8");

test("the day adds up", () => {
  for (const shape of ["normal", "ramadan"] as Shape[]) {
    assert.equal(HOURS[shape].length, CLOSE - OPEN);
    assert.equal(HOURS[shape].reduce((a, b) => a + b, 0), 100);
    for (let x = 0.01; x < 1; x += 0.01) assert.ok(Math.abs(shareBy(hourOf(x, shape), shape) - x) < 1e-9);
  }
  assert.equal(shareBy(OPEN), 0); assert.equal(shareBy(CLOSE), 1);
  assert.equal(clock(12), "12:00 PM"); assert.equal(clock(13.5), "1:30 PM"); assert.equal(clock(7), "7:00 AM");
});

test("the day in the big shelf: 20 sold just before 2 PM, 16 people later", () => {
  assert.equal(STORY.length, WANTED);
  for (let i = 1; i < WANTED; i++) assert.ok(STORY[i] > STORY[i - 1]);
  assert.ok(STORY[SENT - 1] < 14 && STORY[SENT] > 14 && STORY[WANTED - 1] < CLOSE);
  assert.deepEqual([...TAKEN].sort((a, b) => a - b), Array.from({ length: SENT }, (_, i) => i));
  assert.equal(new Set(MISSED).size, WANTED - SENT);
  assert.ok(MISSED.every((s) => s >= 0 && s < SENT));
  assert.deepEqual(new Set(TAKEN.map(juiceAt)).size, JUICES.length);
});

test("bottles are never lost or invented, and both plans see the same customers", () => {
  for (const extra of [0, 2, 4]) {
    const a = run(FIRST, "sales", extra), b = run(FIRST, "clock", extra);
    assert.equal(a.length, DAYS);
    a.forEach((d, i) => assert.equal(d.wanted, b[i].wanted));
    for (const d of [...a, ...b]) {
      assert.equal(d.sold + d.returned, d.sent); assert.equal(d.sold + d.missed, d.wanted);
      assert.ok(d.returned === 0 || d.missed === 0);
      assert.equal(d.emptyAt === null, d.returned > 0);
    }
  }
});

test("plan A is always right and never learns; plan B finds the customers", () => {
  const A = total(run(FIRST, "sales")), days = run(FIRST, "clock"), B = total(days);
  assert.equal(A.accuracy, 1); assert.equal(A.returned, 0); assert.ok(A.missed > 800);
  assert.ok(B.accuracy < A.accuracy && B.sold > A.sold + 600);
  const late = days.slice(14).reduce((s, d) => s + d.sent, 0) / (DAYS - 14);
  assert.ok(Math.abs(late - WANTED) < 3, String(late));
});

test("what the page says about 1,000 shops is true", () => {
  const plain = trial(0), careful = trial(2);
  assert.equal(plain.soldMore, 1000); assert.equal(plain.looksWorse, 1000);
  assert.ok(careful.soldMore > 950 && careful.soldMore < 1000);
  assert.ok(careful.servedClock - careful.servedSales < plain.servedClock - plain.servedSales);
  assert.ok(plain.moreSold > plain.moreBack && plain.moreBack > 0);
});

test("the guess is fair over many days, and never wild", () => {
  const roll = dice(5); let sum = 0, inside = 0; const N = 6000;
  for (let i = 0; i < N; i++) {
    // The number of people changes by chance alone, as in the range on the page.
    let wanted = 0; for (let p = Math.exp(-36), u = roll(), c = p; u > c && wanted < 200;) { wanted++; p *= 36 / wanted; c += p; }
    if (wanted < 20) { sum += wanted; continue; }
    const at = customers(wanted, roll)[19];
    sum += 19 / shareBy(at);
    const [low, high] = range(20, at); if (low <= 36 && 36 <= high) inside++;
  }
  assert.ok(Math.abs(sum / N - 36) < 0.6, String(sum / N));
  assert.ok(inside / N > 0.76 && inside / N < 0.86, String(inside / N));
  assert.equal(Math.round(guess(20, 14)), 36);
  assert.equal(believe({ sent: 20, sold: 20, emptyAt: 7.1 }, "clock"), 60);
  assert.equal(believe({ sent: 20, sold: 12, emptyAt: null }, "clock"), 12);
  assert.ok(believe({ sent: 20, sold: 20, emptyAt: 23 }, "clock") >= 20);
});

test("the Python lines give the same answers", (t) => {
  assert.equal(PYTHON.split("\n").filter((l) => l.trim()).length, 8);
  assert.match(page, /eight lines/);
  const cases = Array.from({ length: 200 }, (_, i) => { const r = dice(i + 1), sent = 5 + Math.floor(r() * 60), out = r() < 0.7; return { sent, sold: out ? sent : Math.floor(r() * sent), emptyAt: out ? 7.2 + r() * 15.7 : null }; });
  const code = `${PYTHON}\nimport json,sys\nH=${JSON.stringify(HOURS.normal)}\ndef share_by(t):\n    t=t-7; w=int(t)\n    return max((sum(H[:w])+(H[w]*(t-w) if w<16 else 0))/100, .01)\nprint(json.dumps([wanted(c["sent"],c["sold"],c["emptyAt"],share_by) for c in json.load(sys.stdin)]+[send_tomorrow([20]*14,2)]))`;
  const ran = ["python3", "python"].map((name) => spawnSync(name, ["-c", code], { input: JSON.stringify(cases), encoding: "utf8" })).find((r) => r.status === 0);
  if (!ran) return t.skip("no Python on this computer");
  const answers = JSON.parse(ran.stdout) as number[];
  cases.forEach((c, i) => assert.ok(Math.abs(answers[i] - believe(c, "clock")) < 1e-9, JSON.stringify(c)));
  assert.equal(answers.at(-1), 22);
});

test("the page is honest about what it is", () => {
  assert.match(page, /not an official Barakat page/); assert.match(page, /are invented/);
  assert.match(page, /robots: \{ index: false/); assert.match(page, /not an AI model/);
});
