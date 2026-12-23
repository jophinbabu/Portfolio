import { between, choose, NONE, pieces, type Margin, type Piece, type Sample } from "./trip.ts";

export type Point = [number, number];
/** One straight edge of a zone: a point is on the inner side when x * nx + y * ny is at most c. */
type Edge = { nx: number; ny: number; c: number };
export type Zone = { corners: Point[]; edges: Edge[] };
export type Rule = { zone: Zone; limit: number };
export type Span = [number, number];
export type Verdict = "yes" | "no" | "unsure";
export type Finding = { verdict: Verdict; sure: Span[]; maybe: Span[] };

/** A zone with outward edges. The corners must make a convex shape, in either direction. */
export function zone(corners: Point[]): Zone {
  const turn = corners.reduce((sum, [x, y], i) => { const [p, q] = corners[(i + 1) % corners.length]; return sum + x * q - p * y; }, 0);
  const loop = turn > 0 ? corners : [...corners].reverse();
  const edges = loop.map(([x, y], i) => {
    const [p, q] = loop[(i + 1) % loop.length], l = Math.hypot(p - x, q - y);
    const nx = (q - y) / l, ny = -(p - x) / l;
    return { nx, ny, c: nx * x + ny * y };
  });
  return { corners: loop, edges };
}

/** The part of 0 to 1 where a value that goes evenly from p to q is at most m. */
function under(span: Span, p: number, q: number, m: number): Span | null {
  if (p <= m && q <= m) return span;
  if (p > m && q > m) return null;
  const at = (m - p) / (q - p);
  const next: Span = p <= m ? [span[0], Math.min(span[1], at)] : [Math.max(span[0], at), span[1]];
  return next[0] <= next[1] ? next : null;
}
const off = (e: Edge, s: Sample) => e.nx * s.x + e.ny * s.y - e.c;
function inside(p: Piece, z: Zone, slack: number): Span | null {
  let span: Span | null = [0, 1];
  for (const e of z.edges) { if (!span) return null; span = under(span, off(e, p.a), off(e, p.b), slack); }
  return span;
}
const TINY = 1e-9;
const clock = (p: Piece, s: Span): Span => [p.a.t + (p.b.t - p.a.t) * s[0], p.a.t + (p.b.t - p.a.t) * s[1]];
function join(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const s of spans) { const last = out[out.length - 1]; if (last && s[0] - last[1] < 1e-6) last[1] = Math.max(last[1], s[1]); else out.push([...s]); }
  return out;
}

/**
 * Was the van over the limit inside the zone? Everything is worked out from the edges of each straight stretch,
 * so no moment between two dots is skipped.
 * "sure" holds the moments where it was, wherever the truth lies in the margin. "maybe" holds the moments where it could have been.
 */
export function judge(line: Piece[], { zone: z, limit }: Rule): Finding {
  const sure: Span[] = [], maybe: Span[] = [];
  for (const p of line) {
    const { metres, kmh } = p.margin, exact = metres === 0 && kmh === 0;
    const wide = inside(p, z, exact ? 0 : metres + TINY);
    if (!wide) continue;
    const could = under(wide, -p.a.v, -p.b.v, exact ? -limit : kmh + TINY - limit);
    // Exactly at the limit is not speeding, so some moment in the span has to be over it.
    if (!could || !over(p, could, exact ? limit : limit - kmh - TINY)) continue;
    maybe.push(clock(p, could));
    const tight = exact ? wide : inside(p, z, -metres - TINY);
    const must = tight && under(tight, -p.a.v, -p.b.v, exact ? -limit : -limit - kmh - TINY);
    if (must && over(p, must, limit + kmh)) sure.push(clock(p, must));
  }
  return { verdict: sure.length ? "yes" : maybe.length ? "unsure" : "no", sure: join(sure), maybe: join(maybe) };
}
const over = (p: Piece, [from, to]: Span, v: number) => p.a.v + ((p.b.v - p.a.v) * (from + to)) / 2 > v;

/** The top speed inside the zone: the least and the most it can have been. Null when the van may not have entered. */
export function topSpeed(line: Piece[], z: Zone): { least: number; most: number } | null {
  let least = -Infinity, most = -Infinity;
  for (const p of line) {
    const wide = inside(p, z, p.margin.metres), tight = inside(p, z, -p.margin.metres);
    const top = (s: Span) => Math.max(...s.map((f) => p.a.v + (p.b.v - p.a.v) * f));
    if (wide) most = Math.max(most, top(wide) + p.margin.kmh);
    if (tight) least = Math.max(least, top(tight) - p.margin.kmh);
  }
  return most === -Infinity ? null : { least: Math.max(0, least), most };
}
export const inZone = (line: Piece[], z: Zone, side: -1 | 0 | 1): Span[] =>
  join(line.flatMap((p) => { const s = inside(p, z, side * p.margin.metres); return s ? [clock(p, s)] : []; }));

export type Step = { line: Piece[]; finding: Finding; asked: Span[]; extra: number[] };

/** Cuts a window of time out of the line and puts better pieces in its place. */
function replace(line: Piece[], fresh: Piece[], from: number, to: number): Piece[] {
  const out: Piece[] = [];
  let placed = false;
  for (const p of line) {
    if (p.a.t < from) out.push(p.b.t <= from ? p : { ...p, b: between(p.a, p.b, from) });
    if (!placed && p.b.t > from) { out.push(...fresh); placed = true; }
    if (p.b.t > to) out.push(p.a.t >= to ? p : { ...p, a: between(p.a, p.b, to) });
  }
  return out;
}

/**
 * When the dots cannot tell, ask the device again, but only for the seconds in doubt and with half the margin.
 * Repeat until the answer is yes or no. In the worst case it ends with every second of that short window.
 */
export function settle(raw: Sample[], kept: number[], margin: Margin, rule: Rule): Step[] {
  let line = pieces(raw, kept, margin), m = margin;
  const known = new Set(kept), steps: Step[] = [{ line, finding: judge(line, rule), asked: [], extra: [] }];
  while (steps[steps.length - 1].finding.verdict === "unsure") {
    m = m.metres > 0.5 && m.kmh > 0.5 ? { metres: m.metres / 2, kmh: m.kmh / 2 } : NONE;
    const windows: Span[] = [];
    for (const [from, to] of steps[steps.length - 1].finding.maybe) {
      let i = 0, j = raw.length - 1;
      while (i < raw.length - 2 && raw[i + 1].t <= from) i++;
      while (j > i + 1 && raw[j - 1].t >= to) j--;
      const last = windows[windows.length - 1];
      if (last && i <= last[1]) last[1] = Math.max(last[1], j); else windows.push([i, j]);
    }
    const extra: number[] = [];
    for (const [i, j] of windows) {
      const picked = choose(raw, m, i, j);
      for (const k of picked) if (!known.has(k)) { known.add(k); extra.push(k); }
      line = replace(line, pieces(raw, picked, m), raw[i].t, raw[j].t);
    }
    steps.push({ line, finding: judge(line, rule), asked: windows.map(([i, j]) => [raw[i].t, raw[j].t]), extra });
  }
  return steps;
}
