import type { Point } from "./rule.ts";
import { placeOn, type Road } from "./world.ts";

/** Triangles with a tone for each corner. Height is the second number, and north is minus the third. */
export type Solid = { pos: number[]; normal: number[]; tone: number[]; index: number[] };
type V = [number, number, number];
export const empty = (): Solid => ({ pos: [], normal: [], tone: [], index: [] });
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function face(s: Solid, corners: V[], tone: V, normal?: V) {
  const n = normal ?? unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]))), at = s.pos.length / 3;
  for (const c of corners) { s.pos.push(...c); s.normal.push(...n); s.tone.push(...tone); }
  for (let i = 1; i < corners.length - 1; i++) s.index.push(at, at + i, at + i + 1);
}
/** A box standing on height y. The long side w runs along the angle. */
export function box(s: Solid, x: number, north: number, w: number, d: number, h: number, angle: number, tone: V, y = 0, roof = tone) {
  const c = Math.cos(angle), n = Math.sin(angle);
  const at = (p: number, q: number, up: number): V => [x + p * c - q * n, y + up, -(north + p * n + q * c)];
  const [a, b] = [w / 2, d / 2], low: V[] = [at(-a, -b, 0), at(a, -b, 0), at(a, b, 0), at(-a, b, 0)], top: V[] = [at(-a, -b, h), at(a, -b, h), at(a, b, h), at(-a, b, h)];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(s, [low[i], low[j], top[j], top[i]], tone); }
  face(s, top, roof, [0, 1, 0]);
}
function palm(s: Solid, x: number, north: number, h: number, spin: number, trunk: V, leaf: V) {
  box(s, x, north, 0.9, 0.9, h, spin, trunk);
  for (let i = 0; i < 9; i++) {
    const a = spin + (i / 9) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), l = 5.6 + (i % 3) * 0.7;
    const at = (out: number, up: number, side: number): V => [x + out * c - side * n, h + up, -(north + out * n + side * c)];
    face(s, [at(0, 0, 0), at(l * 0.55, 1.5, 0.95), at(l * 0.55, 1.5, -0.95)], leaf, [0, 1, 0]);
    face(s, [at(l * 0.55, 1.5, 0.95), at(l, -1.5, 0), at(l * 0.55, 1.5, -0.95)], leaf, [c * 0.5, 0.85, -n * 0.5]);
  }
}
function bush(s: Solid, x: number, north: number, r: number, tone: V, trunk: V) {
  box(s, x, north, 0.8, 0.8, r * 0.7, 0.4, trunk);
  const rows = 4, n = 9, at = (i: number, j: number): V => {
    const a = (i / rows) * Math.PI, b = ((j + (i % 2) / 2) / n) * Math.PI * 2, k = r * (1 + 0.08 * Math.sin(i * 7 + j * 5));
    return [x + k * Math.sin(a) * Math.cos(b), r * 1.15 + k * 0.62 * Math.cos(a), -north + k * Math.sin(a) * Math.sin(b)];
  };
  const mid: V = [x, r * 1.15, -north];
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    for (const t of [[at(i, j), at(i + 1, j), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i, j + 1)]] as V[][]) {
      const m = t.reduce<V>((o, p) => [o[0] + p[0] / 3, o[1] + p[1] / 3, o[2] + p[2] / 3], [0, 0, 0]);
      face(s, t, tone, unit(sub(m, mid)));
    }
  }
}

export type Tones = { wall: V; roof: V; glass: V; leaf: V; trunk: V };
/** The school, a few houses and the trees. Nothing here is a real place. */
export function town(on: Road, school: [number, number], t: Tones): Solid {
  const s = empty();
  const mid = placeOn(on, (school[0] + school[1]) / 2 + 4, -48), a = mid.angle, c = Math.cos(a), n = Math.sin(a);
  const by = (p: number, q: number): Point => [mid.x + p * c - q * n, mid.y + p * n + q * c];
  const put = (p: number, q: number, w: number, d: number, h: number, tone = t.wall, y = 0, roof = t.roof) => box(s, ...by(p, q), w, d, h, a, tone, y, roof);
  put(0, 6, 62, 13, 11); put(-25, 24, 12, 26, 8); put(25, 24, 12, 26, 8); put(0, -2.5, 15, 5, 14);
  for (let i = -4; i <= 4; i++) if (i) { put(i * 6.6, -0.6, 4.2, 0.5, 2.4, t.glass, 6.4, t.glass); put(i * 6.6, -0.6, 4.2, 0.5, 2.4, t.glass, 2, t.glass); }
  put(0, -5.1, 5, 0.5, 5, t.glass, 0, t.glass);
  put(-21, -20, 32, 0.8, 2.2); put(21, -20, 32, 0.8, 2.2);
  put(14, -12, 0.5, 0.5, 19); put(17, -12, 5.6, 0.2, 3.4, t.roof, 15.2);
  for (const [d, side, w, h] of [[24, -44, 15, 8], [58, -52, 17, 10], [96, -40, 14, 7], [130, -58, 18, 9], [378, -44, 16, 9], [414, -56, 15, 7], [452, -42, 17, 10], [40, 62, 16, 7], [92, 70, 14, 6], [420, 58, 16, 7], [462, 66, 14, 6]]) {
    const p = placeOn(on, d, side); box(s, p.x, p.y, w, w * 0.75, h, p.angle, t.wall, 0, t.roof); box(s, p.x + 2, p.y + 2, w * 0.45, w * 0.4, 3, p.angle, t.wall, h, t.roof);
  }
  for (const [d, side, h] of [[16, -13, 12], [46, -13, 13], [76, -13, 11.5], [106, -13, 13], [136, -13, 12], [166, -13, 12.5], [330, -13, 12], [360, -13, 13], [392, -13, 11.5], [424, -13, 12.5], [456, -13, 12], [204, -21, 12], [288, -21, 13]]) {
    const p = placeOn(on, d, side); palm(s, p.x, p.y, h, d * 1.7, t.trunk, t.leaf);
  }
  for (const [d, side, r] of [[30, 30, 5], [74, 38, 6], [122, 30, 5], [168, 42, 6.5], [330, 36, 5.5], [372, 46, 6], [408, 32, 5], [226, -36, 4], [264, -36, 4.4]]) {
    const p = placeOn(on, d, side); bush(s, p.x, p.y, r, t.leaf, t.trunk);
  }
  return s;
}
/** A delivery van, drawn a little larger than real so it can be seen. It points along the first axis. */
export function van(body: V, dark: V, stripe: V): Solid {
  const s = empty();
  box(s, -1.6, 0, 9.4, 5, 5.2, 0, body, 1.1); box(s, 5, 0, 3.8, 4.8, 3.2, 0, body, 1.1);
  box(s, 4.4, 0, 2.6, 4.5, 1.5, 0, dark, 4.3, body); box(s, -1.6, 0, 9.46, 5.06, 0.8, 0, stripe, 2.9);
  for (const x of [-4.2, 4.6]) for (const y of [-2.2, 2.2]) box(s, x, y, 2.2, 0.9, 2.2, 0, dark);
  return s;
}
/** A flat band along the road. */
export function band(on: Road, from: number, to: number, half: number, middle = 0): number[] {
  const out: number[] = [];
  for (let d = from; d < to; d += 3) {
    const [a, b] = [placeOn(on, d), placeOn(on, Math.min(to, d + 3))];
    const e = (p: typeof a, side: number): V => [p.x + Math.sin(p.angle) * side, 0, -(p.y - Math.cos(p.angle) * side)];
    const [p, q, r, s] = [e(a, middle - half), e(b, middle - half), e(b, middle + half), e(a, middle + half)];
    out.push(...p, ...q, ...r, ...p, ...r, ...s);
  }
  return out;
}
