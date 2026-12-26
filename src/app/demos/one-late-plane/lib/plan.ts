/** Sizes: 0 is a small jet, 1 is a wide one, 2 is the double-decker. All times are minutes after 18:00. */
export type Size = 0 | 1 | 2;
export type Flight = { id: number; size: Size; arr: number; dep: number; stand: number; people: number };
export type Move = { id: number; from: number; to: number };
export type Case = { flights: Flight[]; late: Record<number, number>; closed: number[]; now: number };
export type Slot = { id: number; stand: number; arr: number; on: number; off: number; wait: number; push: number };
export type Outcome = { slots: Slot[]; lost: number; waiting: number; held: number; bused: number; changed: number; pushed: number };
export type Plan = { name: string; moves: Move[]; out: Outcome };

export const STANDS = [
  { n: 1, max: 2, bus: false }, { n: 2, max: 2, bus: false }, { n: 3, max: 1, bus: false }, { n: 4, max: 1, bus: false },
  { n: 5, max: 1, bus: false }, { n: 6, max: 1, bus: false }, { n: 7, max: 0, bus: false }, { n: 8, max: 0, bus: false },
  { n: 9, max: 1, bus: true }, { n: 10, max: 1, bus: true },
];
export const STAND = Object.fromEntries(STANDS.map((s) => [s.n, s]));
/** Minutes between one plane leaving a stand and the next one parking there. */
export const GAP = 15;
/** A plane that arrives sooner than this is too close to be sent to another stand. */
export const NOTICE = 15;
/** How long a closed stand stays closed. */
export const CLOSED_FOR = 150;
/** What each thing costs one passenger, in minutes. */
export const BUS = 10, CHANGE = 3;
export const MOST_MOVES = 3;

export const canMove = (f: Flight, now: number) => f.arr >= now + NOTICE;
const quickest = (f: Flight) => Math.round((f.dep - f.arr) * 0.8);

/** Plays one stand forward: who parks when, who waits, and who leaves late because of it. */
function playStand(n: number, list: Flight[], c: Case): Slot[] {
  let free = -Infinity;
  return [...list].sort((a, b) => a.arr - b.arr || a.id - b.id).map((f) => {
    const shut = c.closed.includes(n) && f.arr > c.now ? c.now + CLOSED_FOR : -Infinity;
    const on = Math.max(f.arr, free, shut);
    const own = f.dep + (c.late[f.id] ?? 0);
    const off = Math.max(own, on + quickest(f));
    free = off + GAP;
    return { id: f.id, stand: n, arr: f.arr, on, off, wait: on - f.arr, push: off - own };
  });
}

type Played = { slots: Slot[]; lost: number; waiting: number; held: number; pushed: number };
/** Works out evenings that share the same delays. A stand that did not change is not played twice. */
export function player(c: Case) {
  const flight = new Map(c.flights.map((f) => [f.id, f])), home = new Map<number, Flight[]>(STANDS.map((s) => [s.n, []]));
  for (const f of c.flights) home.get(f.stand)!.push(f);
  const known = new Map<string, Played>();
  const stand = (n: number, list: Flight[], key: string): Played => {
    const old = known.get(key);
    if (old) return old;
    const r: Played = { slots: playStand(n, list, c), lost: 0, waiting: 0, held: 0, pushed: 0 };
    for (const s of r.slots) {
      r.waiting += s.wait; r.lost += flight.get(s.id)!.people * (s.wait + s.push);
      if (s.wait) r.held++;
      if (s.push) r.pushed++;
    }
    known.set(key, r);
    return r;
  };
  return (moves: Move[]): Outcome => {
    const o: Outcome = { slots: [], lost: 0, waiting: 0, held: 0, bused: 0, changed: moves.length, pushed: 0 };
    for (const { n } of STANDS) {
      const out = moves.filter((m) => m.from === n).map((m) => m.id).sort(), in_ = moves.filter((m) => m.to === n).map((m) => m.id).sort();
      const list = out.length || in_.length ? [...home.get(n)!.filter((f) => !out.includes(f.id)), ...in_.map((id) => flight.get(id)!)] : home.get(n)!;
      const r = stand(n, list, `${n}-${out}+${in_}`);
      for (const s of r.slots) o.slots.push(s);
      o.lost += r.lost; o.waiting += r.waiting; o.held += r.held; o.pushed += r.pushed;
    }
    for (const m of moves) {
      const p = flight.get(m.id)!.people;
      o.lost += p * CHANGE;
      if (STAND[m.to].bus && !STAND[m.from].bus) { o.bused += p; o.lost += p * BUS; }
    }
    return o;
  };
}
export const outcome = (c: Case, moves: Move[] = []): Outcome => player(c)(moves);

/**
 * Takes the first plane that has to wait. Either it waits, or it moves, or the plane in its way moves.
 * Every answer leads to a new picture, and the same question is asked again, up to three moves deep.
 */
export function search(c: Case, visit: (moves: Move[], out: Outcome) => number, most = MOST_MOVES) {
  const flight = new Map(c.flights.map((f) => [f.id, f]));
  let limit = Infinity;
  const seen = new Set<string>();
  const play = player(c);
  const go = (moves: Move[], let_: number[], known?: Outcome) => {
    const key = moves.map((m) => `${m.id}>${m.to}`).sort().join() + "|" + [...let_].sort().join();
    if (seen.has(key)) return;
    seen.add(key);
    const fixed = moves.reduce((s, m) => s + flight.get(m.id)!.people * (CHANGE + (STAND[m.to].bus && !STAND[m.from].bus ? BUS : 0)), 0);
    if (fixed >= limit) return;
    const out = known ?? play(moves);
    limit = Math.min(limit, visit(moves, out));
    if (moves.length >= most) return;
    const stuck = out.slots.filter((s) => s.wait > 0 && !let_.includes(s.id)).sort((a, b) => a.arr - b.arr || a.id - b.id)[0];
    if (!stuck) return;
    const ahead = out.slots.filter((s) => s.stand === stuck.stand && s.on < stuck.on);
    for (const id of [stuck.id, ...ahead.map((s) => s.id)]) {
      const f = flight.get(id)!;
      if (!canMove(f, c.now) || moves.some((m) => m.id === id)) continue;
      for (const s of STANDS) if (s.n !== f.stand && s.max >= f.size) go([...moves, { id, from: f.stand, to: s.n }], let_);
    }
    go(moves, [...let_, stuck.id], out);
  };
  go([], []);
}

/** The best plan only. Fast enough to play a thousand evenings. */
export function best(c: Case, most = MOST_MOVES): { moves: Move[]; out: Outcome } {
  let top = { moves: [] as Move[], out: outcome(c) };
  search(c, (moves, out) => { if (out.lost < top.out.lost) top = { moves, out }; return top.out.lost; }, most);
  return top;
}

const same = (a: Move[], b: Move[]) => a.length === b.length && a.every((m) => b.some((q) => q.id === m.id && q.to === m.to));
/** Up to three plans that really differ, best first. */
export function plans(c: Case): Plan[] {
  const all: { moves: Move[]; out: Outcome }[] = [], nothing = outcome(c);
  search(c, (moves, out) => { if (moves.length && out.lost < nothing.lost) all.push({ moves, out }); return Infinity; });
  all.sort((a, b) => a.out.lost - b.out.lost || a.moves.length - b.moves.length);
  if (!all.length) return [];
  const list: Plan[] = [{ name: "Least time lost", ...all[0] }];
  const add = (name: string, p?: { moves: Move[]; out: Outcome }) => { if (p && !list.some((l) => same(l.moves, p.moves))) list.push({ name, ...p }); };
  if (all[0].out.bused) add("No extra buses", all.find((p) => !p.out.bused));
  if (all[0].moves.length > 1) add("Only one change", all.find((p) => p.moves.length === 1));
  if (all[0].out.waiting) add("Shortest wait", all.reduce((a, b) => (b.out.waiting < a.out.waiting ? b : a)));
  if (list.length < 3) add("Next best", all.find((p) => !list.some((l) => same(l.moves, p.moves)) && p.moves.every((m) => !all[0].moves.some((q) => q.id === m.id && q.to === m.to))));
  return list.slice(0, 3).sort((a, b) => a.out.lost - b.out.lost);
}

/** What many people would do by hand: send each stuck plane to the first stand that is free. */
export function firstFree(c: Case): { moves: Move[]; out: Outcome } {
  let moves: Move[] = [];
  const play = player(c);
  const let_ = new Set<number>();
  for (;;) {
    const out = play(moves);
    const stuck = out.slots.filter((s) => s.wait > 0 && !let_.has(s.id)).sort((a, b) => a.arr - b.arr || a.id - b.id)[0];
    if (!stuck) return { moves, out };
    const f = c.flights.find((x) => x.id === stuck.id)!;
    let_.add(f.id);
    if (!canMove(f, c.now)) continue;
    const held = new Set(out.slots.filter((s) => s.wait > 0).map((s) => s.id));
    for (const s of STANDS) {
      if (s.n === f.stand || s.max < f.size) continue;
      const next = [...moves, { id: f.id, from: f.stand, to: s.n }], o = play(next);
      if (o.slots.every((x) => (x.id === f.id ? x.wait === 0 : x.wait === 0 || held.has(x.id)))) { moves = next; break; }
    }
  }
}

/** Why each other stand does or does not work for one plane, with everything else left alone. */
export function reasons(c: Case, id: number) {
  const f = c.flights.find((x) => x.id === id)!;
  return STANDS.filter((s) => s.n !== f.stand).map((s) => {
    if (s.max < f.size) return { stand: s.n, ok: false, kind: "small" as const };
    if (c.closed.includes(s.n)) return { stand: s.n, ok: false, kind: "closed" as const };
    const o = outcome(c, [{ id, from: f.stand, to: s.n }]), here = o.slots.filter((x) => x.stand === s.n);
    const me = here.find((x) => x.id === id)!;
    if (me.wait) { const before = here.filter((x) => x.on < me.on).at(-1)!; return { stand: s.n, ok: false, kind: "taken" as const, by: before.id, at: before.off }; }
    const next = here.find((x) => x.on > me.on && x.wait > 0);
    if (next) return { stand: s.n, ok: false, kind: "next" as const, by: next.id, at: next.arr };
    return { stand: s.n, ok: true, kind: s.bus ? ("bus" as const) : ("free" as const) };
  });
}
