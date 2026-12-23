/** Small solid shapes with flat sides, and the lines a draughtsman would draw around them. */
export type V = [number, number, number];
export type M = Float32Array;
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const size = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => mul(a, 1 / (size(a) || 1));
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const same = (): M => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function times(a: M, b: M): M {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const move = (v: V): M => { const m = same(); m.set(v, 12); return m; };
export const scale = (k: number): M => { const m = same(); m[0] = m[5] = m[10] = k; return m; };
export function spin(axis: "x" | "y" | "z", a: number): M {
  const m = same(), c = Math.cos(a), s = Math.sin(a), [i, j] = axis === "x" ? [1, 2] : axis === "y" ? [2, 0] : [0, 1];
  m[i * 4 + i] = c; m[i * 4 + j] = s; m[j * 4 + i] = -s; m[j * 4 + j] = c;
  return m;
}
export const at = (m: M, p: V): V => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]) as V;
/** Turns the local x axis from one point to another. */
export function between(a: V, b: V): M {
  const x = unit(sub(b, a)), z = unit(cross(x, Math.abs(x[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x), m = same();
  m.set(x, 0); m.set(y, 4); m.set(z, 8); m.set(a, 12);
  return m;
}

/** 0 takes the colour of the part, the others are fixed. */
export const TONE = { part: 0, ink: 1, steel: 2, glass: 3, cream: 4, body: 5, deep: 6, red: 7 } as const;
type Tone = (typeof TONE)[keyof typeof TONE];
type Face = { points: V[]; tone: Tone };
export class Solid {
  faces: Face[] = [];
  private put(points: V[], tone: Tone, m?: M) { this.faces.push({ points: m ? points.map((p) => at(m, p)) : points, tone }); }
  box(center: V, dim: V, tone: Tone = 0, m?: M) {
    const [x, y, z] = center, [w, h, d] = [dim[0] / 2, dim[1] / 2, dim[2] / 2];
    return this.pull([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], z - d, z + d, tone, m);
  }
  /** Pulls a flat outline (counter clockwise in x and y) along z. Outlines with dents are cut into triangles. */
  pull(outline: [number, number][], z0: number, z1: number, tone: Tone = 0, m?: M, side: Tone = tone) {
    const n = outline.length, front = outline.map(([x, y]): V => [x, y, z1]), back = outline.map(([x, y]): V => [x, y, z0]);
    for (const [a, b, c] of cut(outline)) { this.put([front[a], front[b], front[c]], tone, m); this.put([back[c], back[b], back[a]], tone, m); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.put([back[i], back[j], front[j], front[i]], side, m); }
    return this;
  }
  /** A round body along z with its own radius at each end. */
  round(r0: number, r1: number, z0: number, z1: number, tone: Tone = 0, m?: M, n = 24, cap: Tone = tone) {
    const ring = (r: number, z: number) => Array.from({ length: n }, (_, i): V => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, z]);
    const a = ring(r0, z0), b = ring(r1, z1);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.put([a[i], a[j], b[j], b[i]], tone, m); }
    if (r1 > 0) this.put(b, cap, m); if (r0 > 0) this.put([...a].reverse(), cap, m);
    return this;
  }
  /** A flat ring along z. */
  ring(inner: number, outer: number, z0: number, z1: number, tone: Tone = 0, m?: M, n = 32) {
    const p = (r: number, i: number, z: number): V => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, z];
    for (let i = 0; i < n; i++) {
      this.put([p(outer, i, z0), p(outer, i + 1, z0), p(outer, i + 1, z1), p(outer, i, z1)], tone, m); this.put([p(inner, i + 1, z0), p(inner, i, z0), p(inner, i, z1), p(inner, i + 1, z1)], tone, m);
      this.put([p(inner, i, z1), p(outer, i, z1), p(outer, i + 1, z1), p(inner, i + 1, z1)], tone, m); this.put([p(inner, i + 1, z0), p(outer, i + 1, z0), p(outer, i, z0), p(inner, i, z0)], tone, m);
    }
    return this;
  }
  /** A gear with square teeth. */
  gear(r: number, teeth: number, z0: number, z1: number, tone: Tone = 0, m?: M) {
    const o: [number, number][] = [];
    for (let i = 0; i < teeth; i++) for (const [k, q] of [[0, 1], [0.42, 1], [0.55, 0.84], [0.87, 0.84]] as const) { const a = ((i + k) / teeth) * Math.PI * 2; o.push([Math.cos(a) * r * q, Math.sin(a) * r * q]); }
    return this.pull(o, z0, z1, tone, m);
  }
  /** A bent pipe through points. */
  pipe(points: V[], r: number, tone: Tone = 0) {
    for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1]; this.round(r, r, -r * 0.35, size(sub(b, a)) + r * 0.35, tone, times(between(a, b), spin("y", Math.PI / 2)), 10); }
    return this;
  }
  /** Triangles for the fill and one line for each edge, with the two sides that meet there. */
  build() {
    const pos: number[] = [], normal: number[] = [], tone: number[] = [], edges = new Map<string, { a: V; b: V; n: V[] }>();
    const key = (p: V) => p.map((n) => Math.round(n * 500)).join();
    for (const { points, tone: t } of this.faces) {
      let n: V = [0, 0, 0]; for (let i = 0; i < points.length; i++) n = add(n, cross(points[i], points[(i + 1) % points.length])); n = unit(n);
      for (let i = 1; i < points.length - 1; i++) for (const p of [points[0], points[i], points[i + 1]]) { pos.push(...p); normal.push(...n); tone.push(t); }
      points.forEach((a, i) => { const b = points[(i + 1) % points.length], k = [key(a), key(b)].sort(); if (k[0] === k[1]) return; const e = edges.get(k.join("|")); if (e) e.n.push(n); else edges.set(k.join("|"), { a, b, n: [n] }); });
    }
    const line: number[] = [];
    for (const { a, b, n } of edges.values()) {
      const n1 = n[1] ?? mul(n[0], -1), angle = dot(n[0], n1);
      if (angle < 0.9995) line.push(...a, ...b, ...n[0], ...n1, angle < 0.82 || n.length !== 2 ? 1 : 0);
    }
    return { pos, normal, tone, line };
  }
}
/** Ear cutting for a simple outline. */
function cut(o: [number, number][]): [number, number, number][] {
  const left = o.map((_, i) => i), out: [number, number, number][] = [];
  const turn = (a: number, b: number, c: number) => (o[b][0] - o[a][0]) * (o[c][1] - o[a][1]) - (o[b][1] - o[a][1]) * (o[c][0] - o[a][0]);
  for (let guard = 0; left.length > 3 && guard < 4000; guard++) {
    const i = guard % left.length, a = left[(i + left.length - 1) % left.length], b = left[i], c = left[(i + 1) % left.length];
    if (turn(a, b, c) <= 1e-9 || left.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0)) continue;
    out.push([a, b, c]); left.splice(i, 1); guard = -1;
  }
  out.push([left[0], left[1], left[2]]);
  return out;
}
