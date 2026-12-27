import type { Place, Process } from "./process.ts";

/** The plan of the town. x goes along the main road, z comes towards the viewer. Everybody drives on the right, like in Qatar. */
export type Point = [number, number];
export const GAP = 4.4, LOW = 4.5, LANE = 0.36, EXIT = 1.15, ENTRY = 1.55, DEAD = 2.25;

export const houseAt = (i: number) => (i + 1) * GAP;
const exitAt = (i: number) => houseAt(i) + EXIT;
/** Where a road comes back up, just before a house. -1 is the house of the person who asked. */
const entryAt = (i: number) => houseAt(i) - ENTRY;

export function spot(p: Process, place: Place): Point {
  if (place.at === "start") return [0, LANE];
  if (place.at === "end") return [houseAt(p.steps.length), LANE];
  const x = houseAt(place.step);
  return place.at === "dead" ? [exitAt(place.step) - LANE, DEAD - .55] : place.at === "backup" ? [x + 1.75, LANE] : [x, LANE];
}

const stepOf = (p: Process, place: Place) => (place.at === "start" ? -1 : place.at === "end" ? p.steps.length : place.step);

/** The corners of the way from one place to the next. */
export function way(p: Process, from: Place, to: Place): Point[] {
  const a = spot(p, from), b = spot(p, to);
  if (to.at === "dead") return [a, [b[0], LANE], b];
  // Forward is along the main road. Back is down the "no" road, along the low road and up again.
  if (b[0] > a[0]) return [a, b];
  const down = exitAt(from.step) - LANE, up = entryAt(stepOf(p, to)) + LANE;
  return [a, [down, LANE], [down, LOW - LANE], [up, LOW - LANE], [up, LANE], b];
}

/** Rounds the corners, so that the rider does not turn on the spot. */
export function smooth(points: Point[], r = .55): Point[] {
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, d1 / 2, d2 / 2);
    if (k < .01) continue;
    const s: Point = [b[0] + (a[0] - b[0]) / d1 * k, b[1] + (a[1] - b[1]) / d1 * k], e: Point = [b[0] + (c[0] - b[0]) / d2 * k, b[1] + (c[1] - b[1]) / d2 * k];
    for (let t = 0; t <= 8; t++) { const u = t / 8, v = 1 - u; out.push([v * v * s[0] + 2 * u * v * b[0] + u * u * e[0], v * v * s[1] + 2 * u * v * b[1] + u * u * e[1]]); }
  }
  out.push(points[points.length - 1]);
  return out;
}

export const long = (points: Point[]) => points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);

/** The point after a distance, and the direction there. */
export function along(points: Point[], distance: number): { x: number; z: number; turn: number } {
  let left = Math.max(0, distance);
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0], dz = points[i][1] - points[i - 1][1], d = Math.hypot(dx, dz);
    if (left <= d || i === points.length - 1) { const u = d ? Math.min(1, left / d) : 0; return { x: points[i - 1][0] + dx * u, z: points[i - 1][1] + dz * u, turn: Math.atan2(-dz, dx) }; }
    left -= d;
  }
  return { x: points[0][0], z: points[0][1], turn: 0 };
}

export type Road = { x: number; z: number; w: number; d: number };
export type Streets = { roads: Road[]; dead: number[]; low: [number, number] | null };

/** Which roads exist. A step without a plan for "no" gets a dead end. */
export function streets(p: Process): Streets {
  const n = p.steps.length, roads: Road[] = [{ x: houseAt(n) / 2, z: 0, w: houseAt(n) + 4.4, d: 1.7 }], dead: number[] = [], ups = new Set<number>(), downs: number[] = [];
  p.steps.forEach((s, i) => {
    if (!s.who.trim()) return;
    if (s.no === "none") { dead.push(exitAt(i)); roads.push({ x: exitAt(i), z: (DEAD + .3) / 2 + .3, w: 1.45, d: DEAD - .3 }); return; }
    downs.push(exitAt(i));
    ups.add(entryAt(s.no === "prev" && i ? i - 1 : -1));
    // After the last round the answer goes to the person who asked.
    if (s.no === "prev" && s.rounds) ups.add(entryAt(-1));
  });
  if (!downs.length) return { roads, dead, low: null };
  const from = Math.min(...ups) - .72, to = Math.max(...downs) + .72;
  for (const x of [...ups, ...downs]) roads.push({ x, z: LOW / 2, w: 1.45, d: LOW });
  roads.push({ x: (from + to) / 2, z: LOW, w: to - from, d: 1.45 });
  return { roads, dead, low: [from, to] };
}
