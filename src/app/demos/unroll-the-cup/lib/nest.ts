import type { Point } from "./cup.ts";

/** Fits as many flat cups as possible on one press sheet. Tries rows of fans facing one way and rows that alternate, on both sheet directions. */
export type Piece = { x: number; y: number; flip: boolean };
/** `grid` is how many would fit if every piece took a full rectangle. */
export type Layout = { width: number; height: number; pieces: Piece[]; box: { w: number; h: number }; grid: number };
export const SHEET = { long: 1000, short: 700, margin: 12 };

type Shape = { points: Point[]; w: number; h: number };

function shape(points: Point[], flip: boolean): Shape {
  const sign = flip ? -1 : 1;
  const xs = points.map((p) => p.x * sign), ys = points.map((p) => p.y * sign);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { points: xs.map((x, i) => ({ x: x - x0, y: ys[i] - y0 })), w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}

const side = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
function inside(p: Point, poly: Point[]): boolean {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) yes = !yes;
  }
  return yes;
}

/** Do two shapes overlap when the second one is moved by dx, dy? */
export function overlaps(a: Shape, b: Shape, dx: number, dy: number): boolean {
  if (dx >= a.w || dy >= a.h || dx <= -b.w || dy <= -b.h) return false;
  const q = b.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  for (let i = 0; i < a.points.length; i++) {
    const a1 = a.points[i], a2 = a.points[(i + 1) % a.points.length];
    for (let j = 0; j < q.length; j++) {
      const b1 = q[j], b2 = q[(j + 1) % q.length];
      if (side(a1, a2, b1) * side(a1, a2, b2) < 0 && side(b1, b2, a1) * side(b1, b2, a2) < 0) return true;
    }
  }
  return inside(q[0], a.points) || inside(a.points[0], q);
}

const STEP = 0.5;
/** Pushes b against a from the right and returns how far apart they end up. */
function pushLeft(a: Shape, b: Shape): number {
  let d = a.w;
  while (d > STEP && !overlaps(a, b, d - STEP, 0)) d -= STEP;
  return d;
}

function fill(up: Shape, down: Shape, W: number, H: number, alternate: boolean, shift: number): Piece[] {
  const pick = (flip: boolean) => (flip ? down : up);
  const row = (startX: number, startFlip: boolean) => {
    const out: Piece[] = [];
    let x = startX, flip = startFlip;
    while (x + up.w <= W) {
      out.push({ x, y: 0, flip });
      const next = alternate ? !flip : flip;
      x += pushLeft(pick(flip), pick(next));
      flip = next;
    }
    return out;
  };
  const placed: Piece[] = row(0, false);
  let y = 0;
  for (let n = 1; placed.length; n++) {
    const fresh = row(n % 2 ? shift : 0, false);
    const clear = (at: number) => fresh.every((f) => placed.every((p) => !overlaps(pick(p.flip), pick(f.flip), f.x - p.x, at - p.y)));
    let at = y + up.h;
    while (at - STEP > y && clear(at - STEP)) at -= STEP;
    if (at + up.h > H || !fresh.length) break;
    placed.push(...fresh.map((f) => ({ ...f, y: at })));
    y = at;
  }
  return placed;
}

export function nest(points: Point[], sheet = SHEET): Layout {
  const up = shape(points, false), down = shape(points, true);
  let best: Layout | null = null;
  for (const [width, height] of [[sheet.long, sheet.short], [sheet.short, sheet.long]]) {
    const W = width - 2 * sheet.margin, H = height - 2 * sheet.margin;
    for (const alternate of [false, true]) {
      for (const shift of [0, up.w / 4, up.w / 2]) {
        const pieces = fill(up, down, W, H, alternate, shift).map((p) => ({ ...p, x: p.x + sheet.margin, y: p.y + sheet.margin }));
        if (!best || pieces.length > best.pieces.length) best = { width, height, pieces, box: { w: up.w, h: up.h }, grid: 0 };
      }
    }
  }
  const grid = (w: number, h: number) => Math.floor((w - 2 * sheet.margin) / up.w) * Math.floor((h - 2 * sheet.margin) / up.h);
  // Centre the pieces, so the spare paper is shared by all four sides.
  const spare = (total: number, far: number) => (total - sheet.margin - far) / 2;
  const right = Math.max(...best!.pieces.map((p) => p.x)) + up.w, top = Math.max(...best!.pieces.map((p) => p.y)) + up.h;
  const dx = spare(best!.width, right), dy = spare(best!.height, top);
  return { ...best!, pieces: best!.pieces.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })), grid: Math.max(grid(sheet.long, sheet.short), grid(sheet.short, sheet.long)) };
}

/** For the tests: is every piece on the sheet and clear of all others? */
export function valid(points: Point[], l: Layout, margin = SHEET.margin): boolean {
  const up = shape(points, false), down = shape(points, true);
  return l.pieces.every((p, i) =>
    p.x >= margin - 1e-6 && p.y >= margin - 1e-6 && p.x + up.w <= l.width - margin + 1e-6 && p.y + up.h <= l.height - margin + 1e-6 &&
    l.pieces.slice(i + 1).every((q) => !overlaps(p.flip ? down : up, q.flip ? down : up, q.x - p.x, q.y - p.y)));
}
