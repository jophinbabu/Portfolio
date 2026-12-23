/** One second of a drive: time in seconds, place in metres, speed in km/h. */
export type Sample = { t: number; x: number; y: number; v: number };
/** How far the real drive may be from the line between two dots. */
export type Margin = { metres: number; kmh: number };
/** A straight stretch between two moments, and how far the truth can be from it. */
export type Piece = { a: Sample; b: Sample; margin: Margin };

export const between = (a: Sample, b: Sample, t: number): Sample => {
  const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  return { t, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, v: a.v + (b.v - a.v) * f };
};

/**
 * Chooses which samples to send, with the public Ramer-Douglas-Peucker method.
 * Place and speed are checked together, and each sample is compared with the line at its own second.
 * So every sample that is left out is within the margin of the line, in place and in speed.
 */
export function choose(raw: Sample[], margin: Margin, from = 0, to = raw.length - 1): number[] {
  if (margin.metres <= 0 || margin.kmh <= 0) return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const kept = new Set([from, to]), todo: [number, number][] = [[from, to]];
  while (todo.length) {
    const [i, j] = todo.pop()!;
    const a = raw[i], b = raw[j], span = b.t - a.t || 1;
    let worst = 1, at = -1;
    for (let k = i + 1; k < j; k++) {
      const s = raw[k], f = (s.t - a.t) / span;
      const place = Math.hypot(s.x - a.x - (b.x - a.x) * f, s.y - a.y - (b.y - a.y) * f) / margin.metres;
      const speed = Math.abs(s.v - a.v - (b.v - a.v) * f) / margin.kmh;
      const off = place > speed ? place : speed;
      if (off > worst) { worst = off; at = k; }
    }
    if (at > 0) { kept.add(at); todo.push([i, at], [at, j]); }
  }
  return [...kept].sort((p, q) => p - q);
}

export const pieces = (raw: Sample[], kept: number[], margin: Margin): Piece[] =>
  kept.slice(1).map((k, i) => ({ a: raw[kept[i]], b: raw[k], margin }));

export const NONE: Margin = { metres: 0, kmh: 0 };
/** The real drive, second by second. */
export const truth = (raw: Sample[]): Piece[] => pieces(raw, raw.map((_, i) => i), NONE);
