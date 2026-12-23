import { judge, settle, type Point, type Rule } from "./rule.ts";
import { choose, NONE, pieces, truth, type Margin, type Sample } from "./trip.ts";
import { drive, road, zoneOn, type Wish } from "./world.ts";

/** A small random number maker that gives the same trips every time for the same seed. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type Trip = { raw: Sample[]; rule: Rule };
/** A made-up trip past a school: a random road, a random zone and a driver who stays close to the limit. */
export function trip(seed: number): Trip {
  const roll = dice(seed), within = (a: number, b: number) => a + (b - a) * roll();
  const through: Point[] = [[0, 0]];
  let heading = within(-3, 3);
  for (let i = 0; i < 6; i++) { heading += within(-0.7, 0.7); const l = within(55, 95), [x, y] = through[i]; through.push([x + l * Math.cos(heading), y + l * Math.sin(heading)]); }
  const on = road(through), from = on.length * within(0.3, 0.42), to = from + within(60, 130);
  const cruise = within(46, 68), slow = within(31, 43), wishes: Wish[] = [{ from: 0, kmh: cruise }, { from: from - within(5, 55), kmh: slow }];
  if (roll() < 0.5) { const at = within(from, to - 15); wishes.push({ from: at, kmh: slow + within(2, 9) }, { from: at + within(8, 40), kmh: slow }); }
  wishes.push({ from: to + within(-12, 25), kmh: within(46, 64) });
  return { raw: drive(on, wishes, within(0.7, 1.15)), rule: { zone: zoneOn(on, from, to, within(12, 20)), limit: 40 } };
}

export type Row = { sped: boolean; line: boolean; margin: "yes" | "no" | "unsure"; settled: boolean; raw: number; sent: number; extra: number };
export function score({ raw, rule }: Trip, margin: Margin): Row {
  const kept = choose(raw, margin), steps = settle(raw, kept, margin, rule), end = steps[steps.length - 1];
  return {
    sped: judge(truth(raw), rule).verdict === "yes",
    line: judge(pieces(raw, kept, NONE), rule).verdict === "yes",
    margin: steps[0].finding.verdict, settled: end.finding.verdict === "yes",
    raw: raw.length, sent: kept.length, extra: steps.reduce((n, s) => n + s.extra.length, 0),
  };
}

export type Tally = { trips: number; blamed: number; missed: number; unsure: number; wrong: number; wrongAfter: number; raw: number; sent: number; extra: number };
export function tally(rows: Row[]): Tally {
  const count = (f: (r: Row) => boolean) => rows.filter(f).length, sum = (f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0);
  return {
    trips: rows.length, blamed: count((r) => r.line && !r.sped), missed: count((r) => !r.line && r.sped),
    unsure: count((r) => r.margin === "unsure"), wrong: count((r) => r.margin !== "unsure" && (r.margin === "yes") !== r.sped),
    wrongAfter: count((r) => r.settled !== r.sped), raw: sum((r) => r.raw), sent: sum((r) => r.sent), extra: sum((r) => r.extra),
  };
}
