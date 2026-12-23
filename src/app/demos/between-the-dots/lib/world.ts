import { zone, type Point, type Rule, type Zone } from "./rule.ts";
import type { Sample } from "./trip.ts";

export type Road = { points: Point[]; length: number };
/** A smooth road through a few points, cut into one-metre steps. */
export function road(through: Point[]): Road {
  const g = (i: number) => through[Math.min(through.length - 1, Math.max(0, i))];
  const fine: Point[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      fine.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)) as Point);
    }
  }
  fine.push(g(through.length - 1));
  const points: Point[] = [fine[0]];
  let left = 1;
  for (let i = 1; i < fine.length; i++) {
    let [x, y] = fine[i - 1];
    const [p, q] = fine[i];
    let d = Math.hypot(p - x, q - y);
    while (d >= left) { x += ((p - x) * left) / d; y += ((q - y) * left) / d; points.push([x, y]); d -= left; left = 1; }
    left -= d;
  }
  return { points, length: points.length - 1 };
}
export function placeOn(r: Road, s: number, side = 0): { x: number; y: number; angle: number } {
  const at = Math.min(r.length - 1e-6, Math.max(0, s)), i = Math.floor(at), f = at - i;
  const [a, b] = [r.points[i], r.points[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * f + (dy / l) * side, y: a[1] + dy * f - (dx / l) * side, angle: Math.atan2(dy, dx) };
}
/** A rectangle over the road, from one distance to another. */
export function zoneOn(r: Road, from: number, to: number, half: number): Zone {
  const a = placeOn(r, from), b = placeOn(r, to), l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
  return zone([[a.x - uy * half, a.y + ux * half], [a.x + uy * half, a.y - ux * half], [b.x + uy * half, b.y - ux * half], [b.x - uy * half, b.y + ux * half]]);
}

export const LANE = 2.6;
const STEP = 0.1;
/** Moves a van along the road. The pedal gives the push in metres per second squared, and the push builds up as in a real van. */
export class Van {
  s = 0; t = 0; push = 0; v: number; samples: Sample[] = [];
  tickCount = 0;
  readonly on: Road;
  constructor(on: Road, kmh: number) { this.on = on; this.v = kmh / 3.6; this.note(); }
  get done() { return this.s >= this.on.length - 1; }
  private note() {
    const p = placeOn(this.on, this.s, LANE + 0.35 * Math.sin(this.s / 23));
    this.samples.push({ t: this.t, x: p.x, y: p.y, v: this.v * 3.6 });
  }
  step(want: number) {
    this.push += Math.max(-0.55, Math.min(0.55, want - this.push));
    this.v = Math.max(1.2, this.v + this.push * STEP); this.s = Math.min(this.on.length - 1, this.s + this.v * STEP);
    this.tickCount++; this.t = this.tickCount * STEP;
    if (this.tickCount % 10 === 0) { this.t = this.tickCount / 10; this.note(); }
  }
}
export type Wish = { from: number; kmh: number };
/** A driver who aims for a speed from each distance on, and brakes or speeds up to reach it. */
export function drive(on: Road, wishes: Wish[], calm = 1): Sample[] {
  const van = new Van(on, wishes[0].kmh);
  while (!van.done && van.tickCount < 4000) {
    let kmh = wishes[0].kmh;
    for (const w of wishes) if (van.s >= w.from) kmh = w.kmh;
    const gap = kmh / 3.6 - van.v;
    van.step(Math.max(-3.4 * calm, Math.min(1.9 * calm, gap * 1.6)));
  }
  return van.samples;
}

export const TOWN = road([[-225, -62], [-150, -66], [-80, -38], [-20, 4], [50, 22], [120, 8], [180, -26], [235, -36]]);
export const SCHOOL: [number, number] = [190, 300];
export const ZONE = zoneOn(TOWN, SCHOOL[0], SCHOOL[1], 17);
export const LIMIT = 40;
export const RULE: Rule = { zone: ZONE, limit: LIMIT };

export type CaseId = "braked" | "burst" | "fast";
export const CASES: { id: CaseId; van: string; about: string; wishes: Wish[] }[] = [
  { id: "braked", van: "Van 12", about: "Braked just before the school", wishes: [{ from: 0, kmh: 58 }, { from: 162, kmh: 34 }, { from: 303, kmh: 54 }] },
  { id: "burst", van: "Van 7", about: "Sped up a little past the gate", wishes: [{ from: 0, kmh: 55 }, { from: 118, kmh: 37 }, { from: 256, kmh: 42 }, { from: 282, kmh: 37 }, { from: 312, kmh: 53 }] },
  { id: "fast", van: "Van 31", about: "Did not slow down", wishes: [{ from: 0, kmh: 57 }, { from: 150, kmh: 61 }, { from: 330, kmh: 54 }] },
];
