/** Turns a shape into satin stitches: slanted rows of short threads. `inside` says whether a point belongs to the shape. */
export type Stitch = [x1: number, y1: number, x2: number, y2: number];
export type Weave = { gap: number; length: number; angle: number };
const FINE = 0.34;

export function sew(inside: (x: number, y: number) => boolean, w: number, h: number, weave: Weave): Stitch[] {
  const a = (weave.angle * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a), reach = h / Math.sin(a);
  const out: Stitch[] = [];
  let row = 0;
  for (let s = -h / Math.tan(a); s < w; s += weave.gap / Math.sin(a), row++) {
    let start: number | null = null;
    for (let k = 0; k <= reach + FINE; k += FINE) {
      const on = k <= reach && inside(s + k * dx, h + k * dy);
      if (on && start === null) start = k;
      if (on || start === null) continue;
      const long = k - start;
      if (long > 0.9) {
        // Long rows are split into short stitches. Each row starts a little later, like bricks.
        const n = Math.max(1, Math.round(long / weave.length)), slip = n > 1 ? ((row % 3) / 3 - 1 / 3) * (long / n) * 0.8 : 0;
        let from = start;
        for (let j = 1; j <= n; j++) {
          const to = j === n ? k : start + (long * j) / n + slip;
          out.push([s + from * dx, h + from * dy, s + to * dx, h + to * dy]);
          from = to;
        }
      }
      start = null;
    }
  }
  return out;
}

/** Breaks words into lines that fit. */
export function wrap(words: string[], width: (text: string) => number, room: number): string[] {
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(`${last} ${w}`) <= room) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}
