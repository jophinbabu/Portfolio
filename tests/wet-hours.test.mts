import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { clean, messy } from "../src/app/demos/wet-hours/lib/clean.ts";
import type { Cleaned } from "../src/app/demos/wet-hours/lib/clean.ts";
import { dish, STEPS, when } from "../src/app/demos/wet-hours/lib/colony.ts";
import * as M from "../src/app/demos/wet-hours/lib/mold.ts";
import { cause, check, draft } from "../src/app/demos/wet-hours/lib/story.ts";
import { HOURS, START, summer } from "../src/app/demos/wet-hours/lib/summer.ts";

const ok = (text: string): Cleaned => { const c = clean(text); assert.ok(!("problem" in c), "problem" in c ? c.problem : ""); return c as Cleaned; }, steady = (t: number, rh: number, surface: number, hours: number, material: M.Material): M.Log => ({ start: START, t: new Float32Array(hours).fill(t), rh: new Float32Array(hours).fill(rh), places: [{ name: "Wall", note: "", material, surface: new Float32Array(hours).fill(surface) }] });

test("wet hours: the eight worked examples of Research Note 01 come out the same", () => {
  // Humidity, surface, then dew point, humidity at the surface and margin as published. All at 24 degrees.
  const rows: [number, number, string, number, string][] = [[55, 21, "14.4", 66, "6.6"], [65, 21, "17.0", 78, "4.0"], [72, 21, "18.6", 86, "2.4"], [55, 15, "14.4", 96, "0.6"], [72.1, 15.8, "18.7", 100, "-2.9"], [45, 10, "11.3", 100, "-1.3"], [72.1, 22, "18.7", 81, "3.3"], [72.1, 25, "18.7", 68, "6.3"]];
  for (const [rh, s, dew, at, margin] of rows) { assert.equal(M.dewPoint(24, rh).toFixed(1), dew); assert.equal(Math.round(M.atSurface(24, rh, s)), at); assert.equal((s - M.dewPoint(24, rh)).toFixed(1), margin); assert.equal(M.isWet(24, rh, s), +margin < 0); }
});
test("wet hours: the mold index follows the published model", () => {
  // Ojanen and others (2010): pine at 22 degrees and 97 percent needs about 235 hours to reach 1, and as long again to reach 3.
  let s: M.State = { index: 0, dry: 0 }, one = 0, three = 0; for (let h = 1; h < 2000 && !three; h++) { s = M.hour(s, 22, 97, "wood"); if (!one && s.index >= 1) one = h; if (s.index >= 3) three = h; } assert.ok(Math.abs(one - 235) <= 5, `${one}`); assert.ok(Math.abs(three - one - 235) <= 8, `${three}`);
  assert.equal(M.critical(25, "wood"), 80); assert.equal(M.critical(25, "metal"), 85); assert.ok(Math.abs(M.critical(5, "wood") - 88.016) < 0.01); assert.ok(Math.abs(M.critical(20, "wood") - 80) < 0.1); assert.equal(M.critical(10, "cement"), 85);
  const end = (rh: number, m: M.Material) => M.run(steady(24, 100, 22, 24 * 900, m), { name: "", note: "", material: m, surface: new Float32Array(24 * 900).fill(22) }).peak && (() => { let q: M.State = { index: 0, dry: 0 }; for (let h = 0; h < 24 * 900; h++) q = M.hour(q, 22, rh, m); return q.index; })();
  for (const m of ["wood", "paper", "cement", "metal"] as const) { const v = end(97, m); assert.ok(v <= M.highest(22, 97, m) + 1e-6 && v > M.highest(22, 97, m) - 0.6, `${m} ${v}`); } assert.ok(end(97, "wood") > end(97, "paper") && end(97, "paper") > end(97, "cement") && end(97, "cement") > end(97, "metal"));
  // Drying: a little less in the first six hours, nothing until a day has passed, then slowly less. Never below zero.
  let d: M.State = { index: 2, dry: 0 }; const line: number[] = []; for (let h = 0; h < 48; h++) { d = M.hour(d, 22, 50, "wood"); line.push(d.index); } assert.ok(Math.abs(line[5] - (2 - 6 * 0.000133)) < 1e-9); assert.equal(line[22], line[5]); assert.ok(line[40] < line[22]); assert.equal(M.hour({ index: 0, dry: 9 }, 22, 40, "wood").index, 0);
});
test("wet hours: the wettest place is not the moldiest, and a colder AC makes it worse", () => {
  const log = summer(), r = log.places.map((p) => M.run(log, p)), [room, duct, , back] = r; assert.equal(log.t.length, HOURS); assert.ok(duct.wet > 2000 && back.wet < 40); assert.ok(duct.peak < 1 && back.peak > M.LIMIT && back.seen !== null); assert.ok(room.peak < 0.1);
  const peak = (f: M.Fix, i: number) => { const l = M.repair(log, new Set([f])); return M.run(l, l.places[i]).peak; }; assert.ok(peak("colder", 3) > back.peak + 1); assert.ok(peak("dry", 3) < 0.1); assert.ok(peak("wrap", 2) < 0.2 && Math.abs(peak("wrap", 3) - back.peak) < 1e-9); assert.ok(peak("gap", 3) < 1); assert.equal(M.run(log, log.places[3]).peak, back.peak, "the log itself stays as it was");
  const l = steady(24, 72.1, 22, 48, "wood"); l.rh[10] = NaN; const g = M.run(l, l.places[0]); assert.equal(g.known, 47); assert.equal(g.state[10], 3); assert.equal(g.index[10], g.index[9]); assert.equal(g.longest.hours, 37); assert.equal(g.longest.from, 11);
});
test("wet hours: a messy export gives back the true readings, and every repair is counted", () => {
  const text = messy(), c = ok(text), truth = summer(), count = Object.fromEntries(c.notes.map((n) => [n.kind, n.count])); assert.deepEqual({ units: count.units, comma: count.comma, swapped: count.swapped, double: count.double, order: count.order, stuck: count.stuck, gap: count.gap }, { units: 72, comma: 168, swapped: 24, double: 24, order: 1, stuck: 18, gap: 11 }); assert.ok(count.error > 5); assert.equal(c.log.t.length, HOURS); assert.equal(c.dates, "day first");
  const lines = text.split("\n"), bad = lines.filter((l) => /;(999[.,]9|-40[.,]0|N\/A|--|);/.test(l)).length; assert.equal(count.error, bad);
  for (const [a, b] of [[c.log.t, truth.t], [c.log.rh, truth.rh], ...c.log.places.slice(1).map((p, i) => [p.surface, truth.places[i + 1].surface])] as [Float32Array, Float32Array][]) { let known = 0; for (let i = 0; i < HOURS; i++) if (!Number.isNaN(a[i])) { known++; assert.ok(Math.abs(a[i] - b[i]) < 0.051, `${i}: ${a[i]} ${b[i]}`); } assert.ok(known > HOURS - 60); }
  assert.ok(Math.abs(M.run(c.log, c.log.places[3]).peak - M.run(truth, truth.places[3]).peak) < 0.02);
});
test("wet hours: other files work too, and useless ones get a clear answer", () => {
  const rows = (f: (d: Date, i: number) => string, n = 72, from = Date.UTC(2026, 2, 3)) => Array.from({ length: n }, (_, i) => f(new Date(from + i * 36e5), i)).join("\r\n"), p = (n: number) => String(n).padStart(2, "0");
  const us = ok(`Date/Time,Temp (F),Humidity (%),Slab temp (F)\r\n${rows((d, i) => `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/2026 ${d.getUTCHours()}:00,${(75 + (i % 3) / 10).toFixed(1)}°F,"${60 + (i % 5)}",${(70 + (i % 4) / 10).toFixed(1)}`)}`); assert.equal(us.dates, "month first"); assert.equal(us.log.start, Date.UTC(2026, 2, 3)); assert.ok(Math.abs(us.log.t[0] - 23.9) < 0.05); assert.equal(us.log.places[1].name, "Slab"); assert.equal(us.log.places[1].material, "cement"); assert.equal(us.log.t.length, 72);
  const plain = ok(`time\ttemperature\trh\n${rows((d) => `${d.toISOString()}\t24.0\t0.65`, 30)}`); assert.equal(plain.log.places.length, 1); assert.equal(plain.log.rh[0], 65); assert.equal(plain.notes.length, 0);
  for (const t of ["", "hello", "Time;Room C\n2026-01-01 00:00;20", "Time;RH\n", `Time;Room C;RH\n${rows((d) => `${d.toISOString()};24;60`, 5)}`, "Time;Room;RH\nx;y;z"]) assert.ok("problem" in clean(t), t.slice(0, 20)); assert.ok("problem" in clean(`Time;Room C;RH\n${rows((d) => `${d.toISOString()};24;60`, 30)}\n2031-01-01 00:00;24;60`));
});
test("wet hours: wrong numbers in a report are found, right ones pass", () => {
  const c = ok(messy()).log, r = c.places.map((p) => M.run(c, p)), text = draft(c, r), v = check(text, c, r); assert.equal(v.length, 7); assert.equal(v.filter((x) => x.verdict === "wrong").length, 2); assert.equal(v.filter((x) => x.verdict === "right").length, 5); for (const x of v) assert.equal(text.slice(x.from, x.to), x.text);
  const one = (t: string) => check(t, c, r).map((x) => x.verdict); assert.deepEqual(one(`The duct was wet for ${r[1].wet} hours.`), ["right"]); assert.deepEqual(one("The duct was wet for 40 hours."), ["wrong"]); assert.deepEqual(one("It was wet for 40 hours."), ["unknown"]); assert.deepEqual(one("We visited on 14 August and saw 3 places."), []); assert.deepEqual(one("The mold index of the wardrobe back is 3.1 of 6."), ["right"]); assert.deepEqual(one("It costs 500."), ["unknown"]); assert.deepEqual(one(""), []);
  assert.match(cause(c, c.places[3], r[3]).title, /night/); assert.match(cause(c, c.places[1], r[1]).title, /all day/); assert.match(cause(c, c.places[0], r[0]).title, /never long enough/); const dry = steady(24, 40, 22, 480, "wood"); assert.match(cause(dry, dry.places[0], M.run(dry, dry.places[0])).title, /Nothing wrong/);
});
test("wet hours: the dishes are covered exactly as much as the index says", () => {
  const d = dish(5, 96), inside: number[] = []; for (let o = 0; o < 96 * 96; o++) { const x = (((o % 96) + 0.5) / 96) * 2 - 1, y = ((Math.floor(o / 96) + 0.5) / 96) * 2 - 1; if (x * x + y * y <= 1) inside.push(d.data[o * 4]); assert.ok(Number.isFinite(d.data[o * 4])); }
  for (const i of [1, 2, 3, 3.5, 4, 5, 6]) assert.ok(Math.abs(inside.filter((q) => q < M.cover(i)).length / inside.length - M.cover(i)) < 0.002); for (let i = 0; i < 5.8; i += 0.1) assert.ok(M.cover(i + 0.1) > M.cover(i)); assert.ok(M.cover(3) < 0.1 && M.cover(4) >= 0.1 && M.cover(4) <= 0.5 && M.cover(5) > 0.5);
  const log = summer(), w = when(M.run(log, log.places[3]), 120); assert.equal(w.length, STEPS); for (let k = 1; k < STEPS; k++) assert.ok(w[k] >= w[k - 1]);
});
test("wet hours: the Python file gives the same numbers", (t) => {
  if (spawnSync("python3", ["--version"]).status !== 0) return t.skip("no python3 here"); const l = summer(), f = (v: number) => v.toFixed(1), path = join(mkdtempSync(join(tmpdir(), "wet-")), "tidy.csv"); writeFileSync(path, ["Time,Room C,RH,Duct C,Ceiling board C,Wardrobe back C", ...Array.from(l.t, (v, i) => [new Date(l.start + i * 36e5).toISOString().slice(0, 16), f(v), f(l.rh[i]), ...l.places.slice(1).map((p) => f(p.surface[i]))].join(","))].join("\n"));
  const out = spawnSync("python3", [new URL("../public/demos/wet-hours/wet_hours.py", import.meta.url).pathname, path, "Duct C=metal", "Wardrobe back C=wood"], { encoding: "utf8" }).stdout.trim().split("\n"); l.places.slice(1).forEach((p, i) => { const r = M.run(l, p); assert.ok(out[i].includes(`: ${r.wet} h water, ${r.damp} h damp, longest ${r.longest.hours} h, mold index ${r.peak.toFixed(2)}`), out[i]); });
});
