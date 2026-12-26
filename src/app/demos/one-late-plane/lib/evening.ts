import { GAP, STANDS, best, canMove, firstFree, outcome } from "./plan.ts";
import type { Case, Flight, Size } from "./plan.ts";

export const NOW = 30, END = 330;
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const TURN = [60, 95, 125], PEOPLE = [160, 300, 480];

/** A full evening where every plane fits, as long as nobody is late. */
export function makeEvening(seed: number): Flight[] {
  const roll = dice(seed), five = (x: number) => Math.round(x / 5) * 5, used = new Set<number>(), list: Flight[] = [];
  for (const s of STANDS) {
    let t = five(-70 + roll() * 90 + (s.bus ? roll() * 70 : 0));
    while (t < END - 50) {
      const size = (roll() < 0.72 ? s.max : Math.max(0, s.max - 1)) as Size;
      const dep = t + five(TURN[size] + (roll() - 0.4) * 30);
      let id = 0; do id = 100 + Math.floor(roll() * 900); while (used.has(id));
      used.add(id);
      if (dep > NOW + 5) list.push({ id, size, arr: t, dep, stand: s.n, people: Math.round(PEOPLE[size] * (0.82 + roll() * 0.17)) });
      t = dep + GAP + 5 + five(roll() * (s.bus ? 100 : 55));
    }
  }
  return list;
}
export const canBeLate = (f: Flight) => f.dep > NOW + 10 && f.dep < END - 90;

export type Report = { evenings: number; nothing: number; first: number; ours: number; better: number; same: number; worse: number; solved: number; solvedFirst: number; clash: number };
export const emptyReport = (): Report => ({ evenings: 0, nothing: 0, first: 0, ours: 0, better: 0, same: 0, worse: 0, solved: 0, solvedFirst: 0, clash: 0 });

/** One evening with one, two or three late planes. */
export function badEvening(seed: number): Case {
  const flights = makeEvening(seed), roll = dice(seed ^ 0x5bd1e995), late: Record<number, number> = {}, able = flights.filter(canBeLate);
  for (let i = 1 + Math.floor(roll() * 3); i > 0; i--) late[able[Math.floor(roll() * able.length)].id] = 30 + Math.round(roll() * 18) * 5;
  return { flights, late, closed: [], now: NOW };
}
export function runEvenings(r: Report, from: number, count: number) {
  for (let i = 0; i < count; i++) {
    const c = badEvening(from + i), a = outcome(c), b = firstFree(c), o = best(c);
    r.evenings++;
    r.nothing += a.lost; r.first += b.out.lost; r.ours += o.out.lost;
    if (o.out.lost < b.out.lost) r.better++; else if (o.out.lost === b.out.lost) r.same++; else r.worse++;
    if (a.waiting) { r.clash++; if (!o.out.waiting) r.solved++; if (!b.out.waiting) r.solvedFirst++; }
  }
  return r;
}
export const movable = (c: Case) => c.flights.filter((f) => canMove(f, c.now));
export const clock = (m: number) => { const t = 18 * 60 + Math.round(m); return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
