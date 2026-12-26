import { STAND, outcome, plans } from "../lib/plan.ts";
import type { Case } from "../lib/plan.ts";

const whole = (v: unknown, from: number, to: number): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to;
/** Checks what somebody sent, and says in words what is wrong with it. */
export function check(body: unknown): { ok: true; value: Case } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  if (!body || typeof body !== "object" || Array.isArray(body)) return no("Send a JSON object.");
  const { flights, late = {}, closed = [], now = 30 } = body as Record<string, unknown>;
  if (!Array.isArray(flights) || !flights.length || flights.length > 60) return no("flights must be a list of 1 to 60 flights.");
  const ids = new Set<number>(), clean: Case["flights"] = [];
  for (const f of flights as Record<string, unknown>[]) {
    if (!f || !whole(f.id, 1, 9999) || ids.has(f.id)) return no("Every flight needs its own id, from 1 to 9999.");
    if (!whole(f.size, 0, 2) || !whole(f.stand, 1, 10) || STAND[f.stand].max < f.size) return no(`Flight ${f.id} needs a size from 0 to 2 and a stand from 1 to 10 that fits it.`);
    if (!whole(f.arr, -300, 1440) || !whole(f.dep, -300, 1740) || f.dep <= f.arr || !whole(f.people, 0, 900)) return no(`Flight ${f.id} needs whole numbers for arr, dep and people, and dep after arr.`);
    ids.add(f.id); clean.push({ id: f.id, size: f.size as 0 | 1 | 2, stand: f.stand, arr: f.arr, dep: f.dep, people: f.people });
  }
  if (!late || typeof late !== "object" || Array.isArray(late) || Object.keys(late).length > 5) return no("late must be an object with up to 5 flights, such as {\"868\": 70}.");
  for (const [id, m] of Object.entries(late)) if (!ids.has(Number(id)) || !whole(m, 0, 600)) return no("late needs known flight ids and 0 to 600 minutes.");
  if (!Array.isArray(closed) || closed.length > 10 || !closed.every((n) => whole(n, 1, 10))) return no("closed must be a list of stand numbers.");
  if (!whole(now, -300, 1440)) return no("now must be a whole number of minutes after 18:00.");
  return { ok: true, value: { flights: clean, late: late as Record<number, number>, closed: closed as number[], now } };
}
export const answer = (c: Case) => {
  const small = (o: ReturnType<typeof outcome>) => ({ lostMinutes: o.lost, waitingMinutes: o.waiting, peopleByBus: o.bused, waits: o.slots.filter((s) => s.wait).map(({ id, stand, wait }) => ({ id, stand, wait })) });
  return { nothing: small(outcome(c)), plans: plans(c).map((p) => ({ name: p.name, moves: p.moves, ...small(p.out) })) };
};
