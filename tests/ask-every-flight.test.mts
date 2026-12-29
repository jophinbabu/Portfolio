import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { RULE, cleanRun, failsWithin, judge, lines, straightFails } from "../src/app/demos/ask-every-flight/lib/gate.ts";
import type { Rule } from "../src/app/demos/ask-every-flight/lib/gate.ts";
import { fewer, minutesFor, seen, span, tried } from "../src/app/demos/ask-every-flight/lib/cover.ts";
import { DAY, FLIGHTS, PEOPLE, SEATS, WAYS, letsItOut, makeDay, play, random } from "../src/app/demos/ask-every-flight/lib/day.ts";
import { average, readTable, verdict } from "../src/app/demos/ask-every-flight/lib/table.ts";

const FILE = "public/demos/ask-every-flight/flight_gate.py";
const python = ["python3", "python", "py"].find((c) => spawnSync(c, ["--version"]).status === 0);
const BASE = { normal: 0.01, broken: 0.5, alarm: 0.01, miss: 0.05 };

/** Exact chance that a flight with failure rate p is ever stopped (or ever cleared) in the first `max` check-ins. */
function ever(what: "stop" | "clear", p: number, r: Rule, max: number) {
  const l = lines(r);
  let now = new Float64Array(max + 2), done = 0;
  now[0] = 1;
  for (let n = 1; n <= max; n++) {
    const next = new Float64Array(max + 2);
    for (let x = 0; x < n; x++) if (now[x] > 0) { next[x] += now[x] * (1 - p); next[x + 1] += now[x] * p; }
    for (let x = 0; x <= n; x++) if (next[x] > 0 && judge(n - x, x, l) === what) { done += next[x]; next[x] = 0; }
    now = next;
  }
  return done;
}

test("a healthy release is stopped in fewer than 1 of 100 cases, for all flights together and at every look", () => {
  for (const [normal, broken] of [[0.01, 0.5], [0.01, 0.2], [0.002, 0.5]]) {
    const one = ever("stop", normal, { ...RULE, normal, broken }, 3000);
    assert.ok(1 - (1 - one) ** FLIGHTS < RULE.alarm, `${normal} ${broken}: ${one}`);
  }
});
test("a broken flight is almost never cleared, and it is stopped", () => {
  for (const broken of [0.1, 0.3, 0.5, 0.9]) {
    const r = { ...RULE, broken };
    assert.ok(ever("clear", broken, r, 600) <= RULE.miss + 1e-9, String(broken));
    assert.ok(ever("stop", broken, r, 600) > 0.95);
  }
});
test("the words on the page: 3 failures within the first 6 tries, 5 clean tries", () => {
  const l = lines(RULE);
  assert.equal(straightFails(l), 3); assert.equal(failsWithin(3, l), 6); assert.equal(cleanRun(l), 5);
  assert.equal(judge(0, 2, l), "wait"); assert.equal(judge(0, 3, l), "stop"); assert.equal(judge(3, 3, l), "stop"); assert.equal(judge(4, 3, l), "wait");
  assert.equal(judge(4, 0, l), "wait"); assert.equal(judge(5, 0, l), "clear"); assert.equal(judge(0, 0, l), "wait");
});
test("the pictures of the rule are right for every setting of the two sliders", () => {
  for (const normal of [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05]) for (const broken of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) for (const groups of [1, 11, 143, 2000]) {
    const l = lines({ ...RULE, normal, broken, groups }), f = straightFails(l), c = cleanRun(l), room = Math.max(f, failsWithin(f, l));
    assert.equal(judge(0, f, l), "stop"); assert.notEqual(judge(0, f - 1, l), "stop");
    assert.equal(judge(room - f, f, l), "stop"); assert.notEqual(judge(room - f + 1, f, l), "stop");
    assert.equal(judge(c, 0, l), "clear"); assert.notEqual(judge(c - 1, 0, l), "clear");
  }
});
test("the day has the public size, and every passenger has one seat", () => {
  assert.equal(FLIGHTS, 143); assert.equal(PEOPLE, 18213);
  for (const seed of [1, 7, 1707]) {
    const d = makeDay(seed), used = new Set<number>();
    assert.equal(d.at.length, PEOPLE); assert.equal(d.booked.length, FLIGHTS);
    for (let i = 0; i < d.at.length; i++) { used.add(d.flight[i] * SEATS + d.seat[i]); assert.ok(d.at[i] >= 0 && d.at[i] < DAY && d.seat[i] < SEATS); if (i) assert.ok(d.at[i] >= d.at[i - 1]); }
    assert.equal(used.size, PEOPLE);
  }
});
test("the opening day tells the story on the page", () => {
  const d = makeDay(1707), [a, b, c] = WAYS.map((w) => play(d, w, 0.05));
  assert.equal(d.broken + 1, 60); assert.equal(d.booked[d.broken], 127);
  assert.deepEqual([a.answer, a.tried, a.failed, a.hit, a.knew], ["released", 18, 0, 123, null]);
  assert.ok((a.allTried - a.allFailed) / a.allTried >= 0.99);
  assert.deepEqual([b.answer, b.hit, b.blamed], ["stopped", 3, d.broken]); assert.equal(span(b.knew!), "9 h 9 min"); assert.ok((b.tried - b.failed) / b.tried > 0.99);
  assert.deepEqual([c.answer, c.hit, c.blamed], ["stopped", 0, d.broken]); assert.equal(span(c.knew!), "5 minutes");
});
test("checking every flight stops after about three people for every size of the test", () => {
  for (const share of [0.05, 0.2, 0.5]) {
    let hit = 0;
    for (let s = 1; s <= 60; s++) { const r = play(makeDay(s), "flights", share); hit += r.hit; assert.ok(r.hit <= 5); if (r.answer === "stopped") assert.equal(r.blamed, makeDay(s).broken); }
    assert.ok(hit / 60 > 2.8 && hit / 60 < 3.2, String(hit / 60));
  }
});
test("the chance that the average lets it out agrees with simulated days", () => {
  for (const share of [0.05, 0.5]) {
    let out = 0;
    for (let s = 1; s <= 400; s++) if (play(makeDay(s + 5000), "average", share).answer === "released") out++;
    assert.ok(Math.abs(out / 400 - letsItOut(share)) < 0.07, `${share} ${out / 400} ${letsItOut(share)}`);
  }
});
test("the planner agrees with a simulation and stays in range", () => {
  const p = { people: PEOPLE, flights: FLIGHTS, share: 0.05, minutes: 30 };
  assert.equal(Math.round(tried(p)), 19); assert.deepEqual(seen(p, 5), { met: 18, enough: 0, never: 125 });
  const r = random(3), q = { ...p, share: 0.1 , minutes: 720 };
  let met = 0, enough = 0;
  for (let k = 0; k < 200; k++) {
    const n = new Array(FLIGHTS).fill(0);
    for (let i = 0; i < PEOPLE; i++) if (r() < q.share * (q.minutes / DAY)) n[Math.floor(r() * FLIGHTS)]++;
    met += n.filter((x) => x > 0).length / 200; enough += n.filter((x) => x >= 5).length / 200;
  }
  const s = seen(q, 5);
  assert.ok(Math.abs(s.met - met) < 1.2); assert.ok(Math.abs(s.enough - enough) < 1.5, `${s.enough} ${enough}`);
  assert.ok(Math.abs(1 - fewer(5, tried({ ...q, minutes: minutesFor(q, 5) }) / FLIGHTS) - 0.95) < 1e-6);
  for (const people of [1, 50, 5_000_000]) for (const flights of [1, 400]) for (const share of [0.01, 0.5]) for (const minutes of [5, 1440]) {
    const x = seen({ people, flights, share, minutes }, 5);
    assert.ok(x.met >= 0 && x.enough >= 0 && x.enough <= x.met && x.met + x.never === flights);
  }
  assert.equal(span(1), "1 minute"); assert.equal(span(60), "1 hour"); assert.equal(span(61), "1 h 1 min"); assert.equal(span(2880), "2 days");
});
test("the table on the page reads counts and says what is wrong", () => {
  const ok = readTable("flight,worked,failed\nA,40,0\nB;0;3\nC\t2\t0\nA,1,1\n", BASE);
  assert.deepEqual(ok.rows!.map((r) => [r.name, r.worked, r.failed, r.answer]), [["B", 0, 3, "stop"], ["C", 2, 0, "wait"], ["A", 41, 1, "clear"]]);
  assert.equal(verdict(ok.rows!), "stop"); assert.equal(average(ok.rows!)!.toFixed(4), "0.9149");
  assert.match(readTable("A,1", BASE).problem!, /^Line 1: write a name/); assert.match(readTable("A,1,0\n,2,0", BASE).problem!, /^Line 2: the name/);
  assert.match(readTable("A,1,-2", BASE).problem!, /whole numbers/); assert.match(readTable(" \n", BASE).problem!, /at least one line/);
  assert.equal(verdict(readTable("A,0,0", BASE).rows!), "wait"); assert.equal(average(readTable("A,0,0", BASE).rows!), null);
});

test("the Python file gives the same answers as the page in 20,000 random cases", { skip: !python }, () => {
  const r = random(11), pick = <T,>(x: T[]) => x[Math.floor(r() * x.length)];
  const cases = Array.from({ length: 20_000 }, () => {
    const rule = { normal: pick([0.001, 0.005, 0.01, 0.03]), broken: pick([0.1, 0.3, 0.5, 0.9]), alarm: pick([0.01, 0.05]), miss: pick([0.05, 0.1]), groups: 1 + Math.floor(r() * 400) };
    const n = Math.floor(r() ** 2 * 300), failed = Math.floor(r() ** 3 * (n + 1));
    return [rule.normal, rule.broken, rule.alarm, rule.miss, rule.groups, n - failed, failed];
  });
  const code = `import json,sys,importlib.util as u
s=u.spec_from_file_location("g",sys.argv[1]); g=u.module_from_spec(s); sys.dont_write_bytecode=True; s.loader.exec_module(g)
print(json.dumps([g.judge(w,f,*g.limits(a,b,c,d,e)) for a,b,c,d,e,w,f in json.load(sys.stdin)]))`;
  const run = spawnSync(python!, ["-c", code, FILE], { input: JSON.stringify(cases), encoding: "utf8", maxBuffer: 1e8 });
  assert.equal(run.status, 0, run.stderr);
  const mine = cases.map(([normal, broken, alarm, miss, groups, w, f]) => judge(w, f, lines({ normal, broken, alarm, miss, groups })));
  assert.deepEqual(JSON.parse(run.stdout), mine);
  for (const a of ["stop", "clear", "wait"]) assert.ok(mine.filter((x) => x === a).length > 500, a);
});
test("the Python file ends with the right code and does not forget a flight", { skip: !python }, () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-"));
  const put = (name: string, text: string) => { const p = join(dir, name); writeFileSync(p, text); return p; };
  const go = (...args: string[]) => { const x = spawnSync(python!, [FILE, ...args], { encoding: "utf8" }); return { code: x.status, out: x.stdout, err: x.stderr }; };
  try {
    const good = put("good.csv", "\ufeffflight,worked,failed\r\nA1,30,0\r\nA2,25,0\r\n"), both = put("both.txt", "A1\nA2\n"), three = put("three.txt", "A1\nA2\nA3\n");
    assert.equal(go(good).code, 0); assert.equal(go(good, "--expected", both).code, 0);
    const wait = go(good, "--expected", three);
    assert.equal(wait.code, 3); assert.match(wait.out, /A3 {2}0 worked, 0 failed/);
    const stop = go(put("bad.csv", "A1,900,1\nA2,0,4\n"));
    assert.equal(stop.code, 1); assert.match(stop.out, /^STOP {3}A2/); assert.match(stop.out, /Average: 99\.45% worked/);
    assert.equal(go(put("one.csv", "A1,2,0\n")).code, 3);
    for (const bad of ["A1,2\n", "A1,x,1\n", "", "A1,-1,0\n"]) { const x = go(put("x.csv", bad)); assert.equal(x.code, 2, bad); assert.match(x.err, /Cannot read the input/); }
    assert.equal(go(join(dir, "missing.csv")).code, 2); assert.equal(go(good, "--normal", "0.6").code, 2); assert.equal(go(good, "--normal", "5").code, 2);
    assert.equal(go(good, "--broken", "0.1").code, 3, "a smaller fault needs more tries");
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.doesNotMatch(readFileSync(FILE, "utf8"), /[\u2013\u2014\u00b7\u2192]/);
});
