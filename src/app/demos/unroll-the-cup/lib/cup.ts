/** A paper cup is a slice of a cone. Slit it down the back and it lies flat as a fan: two arcs around one centre. All lengths are in mm. */
export type SizeId = "4" | "7" | "8" | "12" | "16";
export type Size = { id: SizeId; use: string; top: number; bottom: number; height: number };

/** Common sizes for double wall cups. A factory would put the sizes of its own moulds here. */
export const SIZES: Size[] = [
  { id: "4", use: "Espresso", top: 63, bottom: 44, height: 60 },
  { id: "7", use: "Karak", top: 73, bottom: 53, height: 78 },
  { id: "8", use: "Flat white", top: 80, bottom: 57, height: 92 },
  { id: "12", use: "Latte", top: 90, bottom: 60, height: 112 },
  { id: "16", use: "Large latte", top: 90, bottom: 60, height: 135 },
];
export const size = (id: SizeId) => SIZES.find((s) => s.id === id)!;

/** The printed wall starts just above the foot and stops just under the rolled rim. */
export const FOOT = 3;
export const LIP = 4;
export const BLEED = 3;
export const GLUE = 8;

export type Fan = {
  /** Distance from the centre to the inner and outer arc, and the angle of the fan. */
  inner: number; outer: number; angle: number;
  /** Extra angle for the strip that is glued under the seam. */
  glue: number;
  /** The artwork is drawn on a straight strip of this size. At `mid` one strip mm is one paper mm. */
  mid: number; stripW: number; stripH: number;
  /** Size of the flat piece without the glue strip. */
  width: number; height: number;
};

export const radiusAt = (c: Size, y: number) => (c.bottom + ((c.top - c.bottom) * y) / c.height) / 2;

export function fan(c: Size): Fan {
  const slope = (c.top - c.bottom) / 2 / c.height;
  const sin = slope / Math.hypot(1, slope);
  const inner = radiusAt(c, FOOT) / sin;
  const outer = radiusAt(c, c.height - LIP) / sin;
  const angle = 2 * Math.PI * sin;
  const mid = Math.sqrt(inner * outer);
  return {
    inner, outer, angle, mid, glue: GLUE / mid,
    stripW: mid * angle, stripH: mid * Math.log(outer / inner),
    width: 2 * outer * Math.sin(angle / 2), height: outer - inner * Math.cos(angle / 2),
  };
}

export type Point = { x: number; y: number };

/** Strip to paper. The logarithm keeps every small shape in proportion: a circle on the strip is a circle on the cup, only a little smaller near the foot. */
export function toPaper(f: Fan, x: number, y: number): Point {
  const turn = (x - f.stripW / 2) / f.mid;
  const s = f.outer * Math.exp(-y / f.mid);
  return { x: s * Math.sin(turn), y: s * Math.cos(turn) };
}

/** Paper to strip, the exact reverse. */
export function toStrip(f: Fan, p: Point): Point {
  return { x: f.stripW / 2 + f.mid * Math.atan2(p.x, p.y), y: f.mid * Math.log(f.outer / Math.hypot(p.x, p.y)) };
}

/** What goes wrong when a flat design is dropped on the fan without shaping it. */
export function straightFault(f: Fan) {
  return { drop: f.outer * (1 - Math.cos(f.angle / 2)), tilt: (f.angle / 4) * (180 / Math.PI) };
}

const arc = (r: number, from: number, to: number, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return { x: r * Math.sin(a), y: r * Math.cos(a) }; });

/** Outline as points, y up. With bleed it is the space one piece needs on the press sheet, glue strip included. */
export function outline(f: Fan, bleed = 0, n = 14): Point[] {
  const left = -f.angle / 2 - bleed / f.inner, right = f.angle / 2 + f.glue + bleed / f.inner;
  return [...arc(f.outer + bleed, left, right, n), ...arc(f.inner - bleed, right, left, n)];
}

export function area(p: Point[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; }
  return Math.abs(a) / 2;
}
