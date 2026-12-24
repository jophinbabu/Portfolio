/**
 * How much chance is really in a drawn line? The mobile wallet of today counts two bits for every point, so a line along a
 * ruler counts as much as a wild scribble. Here four guessers watch the line and try to say the next point before it comes.
 * The more often one of them is right, the less the line is worth. This is a small version of the predictors in NIST SP 800-90B.
 */
export type Point = { x: number; y: number; /** Milliseconds. */ t: number; /** First point after the finger was lifted. */ start?: boolean };
/** What the app counts for each point today. The guessers can only lower it. */
export const MOST = 2;
/** Points closer than this are the shaking of a resting finger. */
export const STEP = 3;
const Z = 2.576, KINDS = 64;

/** The lowest bits of place and time, mixed exactly as in the app. */
export const symbol = (p: Point, before: Point) => ((Math.round(p.x) & 7) ^ ((Math.round(p.y) & 7) << 3) ^ (Math.round(p.t - before.t) & 15)) & 63;

export type Guesser = { id: "count" | "repeat" | "remember" | "extend"; name: string; how: string; right: number; of: number };
export type Measure = { points: number; /** What counting points would say. */ counted: number; /** What is left after the best guesser. */ bits: number; perPoint: number; guessers: Guesser[]; best: number; /** For every point: did the best guesser say it before it came? Points without a guess count as said. */ said: boolean[] };

/** Adds up all strokes. The first point of a stroke has nothing before it, so nobody guesses it. */
export function measure(points: Point[]): Measure {
  const s: number[] = [], line: ([number, number] | null)[] = [], from: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const p = points[i], a = points[i - 1], b = points[i - 2], c = points[i - 3]; if (p.start) continue;
    s.push(symbol(p, a)); from.push(i);
    // The same step again, and the same bend again, both in the same time.
    if (!b || a.start) { line.push(null); continue; } const dx = a.x - b.x, dy = a.y - b.y, t = 2 * a.t - b.t, on = symbol({ x: a.x + dx, y: a.y + dy, t }, a); let bent = on;
    if (c && !b.start) { const ex = b.x - c.x, ey = b.y - c.y, l = ex * ex + ey * ey || 1, u = (dx * ex + dy * ey) / l, v = (dy * ex - dx * ey) / l; bent = symbol({ x: a.x + dx * u - dy * v, y: a.y + dx * v + dy * u, t }, a); } line.push([on, bent]);
  }
  const told = { count: [] as boolean[], repeat: [] as boolean[], remember: [] as boolean[], extend: [] as boolean[] }, right = { count: 0, repeat: 0, remember: 0, extend: 0 }, of = { count: 0, repeat: 0, remember: 0, extend: 0 }, seen = new Array<number>(KINDS).fill(0), LAGS = 8, lag = new Array<number>(LAGS + 1).fill(0), after = [new Map<number, Map<number, number>>(), new Map<number, Map<number, number>>()], hits = [0, 0], bends = [0, 0];
  const top = (m: Map<number, number> | undefined) => { let best = -1, n = 0; m?.forEach((c, v) => { if (c > n) { n = c; best = v; } }); return best; }, key = (i: number, order: number) => (order ? s[i - 1] * KINDS + s[i - 2] : s[i - 1]);
  for (let i = 0; i < s.length; i++) {
    const now = s[i];
    if (i > 0) { let best = 0; for (let v = 1; v < KINDS; v++) if (seen[v] > seen[best]) best = v; of.count++; if (best === now) right.count++; told.count[i] = best === now; }
    if (i > 0) { let l = 1; for (let k = 2; k <= Math.min(LAGS, i); k++) if (lag[k] > lag[l]) l = k; of.repeat++; if (s[i - l] === now) right.repeat++; told.repeat[i] = s[i - l] === now; for (let k = 1; k <= Math.min(LAGS, i); k++) if (s[i - k] === now) lag[k]++; }
    if (i > 1) { const g = [0, 1].map((o) => (i > o + 1 ? top(after[o].get(key(i, o))) : -1)), o = g[1] >= 0 && hits[1] >= hits[0] ? 1 : 0; of.remember++; if (g[o] === now) right.remember++; told.remember[i] = g[o] === now; g.forEach((v, k) => { if (v === now) hits[k]++; }); }
    const next = line[i]; if (next) { const g = next[bends[1] > bends[0] ? 1 : 0]; of.extend++; if (g === now) right.extend++; told.extend[i] = g === now; next.forEach((v, k) => { if (v === now) bends[k]++; }); }
    for (const o of [0, 1]) if (i > o) { const k = key(i, o), m = after[o].get(k) ?? new Map<number, number>(); m.set(now, (m.get(now) ?? 0) + 1); after[o].set(k, m); } seen[now]++;
  }
  const guessers: Guesser[] = [
    { id: "count", name: "The counter", how: "bets on what came most often", right: right.count, of: of.count }, { id: "repeat", name: "The parrot", how: "says what came a few points ago", right: right.repeat, of: of.repeat },
    { id: "remember", name: "The memory", how: "recalls what followed last time", right: right.remember, of: of.remember }, { id: "extend", name: "The ruler", how: "makes the same step or bend again", right: right.extend, of: of.extend },
  ];
  const worth = guessers.map((g) => perPoint(g.right, g.of)), best = worth.reduce((b, w, i) => (w < worth[b] || (w === worth[b] && guessers[i].right * Math.max(1, guessers[b].of) > guessers[b].right * Math.max(1, guessers[i].of)) ? i : b), 0), each = Math.min(MOST, worth[best]), said = points.map(() => true), by = told[guessers[best].id]; from.forEach((at, i) => { said[at] = by[i] ?? false; });
  return { points: s.length, counted: s.length * MOST, bits: Math.floor(s.length * each), perPoint: each, guessers, best, said };
}
/** Bits per point if somebody guesses right `right` times out of `of`. Leaves room for bad luck in the count (99 percent). */
export function perPoint(right: number, of: number): number {
  if (of < 2) return MOST; const p = right / of, high = Math.max(1 - 0.01 ** (1 / of), p + Z * Math.sqrt((p * (1 - p)) / (of - 1))); return Math.max(0, -Math.log2(Math.min(1, Math.max(high, 1 / KINDS))));
}
