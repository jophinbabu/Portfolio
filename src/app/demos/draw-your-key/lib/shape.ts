/** Turns a drawn line into wire, and twelve words into a cut blade. Plain triangles, no library. */
export type V = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => k * k * (3 - 2 * k);
/** Place, normal, heat (0 is bare steel, 1 is blue), kind (0 polished, 1 brushed). */
export const STRIDE = 8;
export type Mesh = { data: Float32Array; index: Uint32Array };
export const CUTS = 12, GAP = 0.5, FIRST = 0.55, TOP = 0.55, LOW = -0.55, DEEP = 0.5, LENGTH = 6.75, TIP = 6.3;
export const cutAt = (i: number) => FIRST + i * GAP;

/** The upper edge of the blade at `x`. Every cut takes away a piece with sloping sides. */
export function edge(x: number, depths: number[]): number { let y = TOP; for (let i = 0; i < depths.length; i++) y = Math.min(y, TOP - depths[i] * DEEP + Math.max(0, Math.abs(x - cutAt(i)) - 0.1) * 1.3); return x > TIP ? Math.min(y, TOP - (x - TIP) * 1.1) : y; }

class Maker {
  data: number[] = []; index: number[] = [];
  point(p: V, n: V, heat: number, kind: number) { this.data.push(...p, ...n, heat, kind); return this.data.length / STRIDE - 1; }
  quad(a: V, b: V, c: V, d: V, heat: [number, number], kind: number) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n: V = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-7) return; n = n.map((v) => v / l) as V;
    const q = [this.point(a, n, heat[0], kind), this.point(b, n, heat[1], kind), this.point(c, n, heat[1], kind), this.point(d, n, heat[0], kind)]; this.index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  /** Turns an outline of [radius, place] around the x axis. */
  turn(line: [number, number][], at: V, n: number, heat: (x: number) => number, axis: "x" | "y" = "x", kind = 0) {
    for (let i = 0; i < line.length - 1; i++) { const [r0, d0] = line[i], [r1, d1] = line[i + 1], l = Math.hypot(r1 - r0, d1 - d0) || 1, nr = (d1 - d0) / l, nd = -(r1 - r0) / l, first = this.data.length / STRIDE;
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), put = (r: number, d: number): V => (axis === "x" ? [at[0] + d, at[1] + c * r, at[2] + s * r] : [at[0] + c * r, at[1] + d, at[2] + s * r]), dir: V = axis === "x" ? [nd, c * nr, s * nr] : [c * nr, nd, s * nr]; this.point(put(r0, d0), dir, heat(d0), kind); this.point(put(r1, d1), dir, heat(d1), kind); }
      for (let k = 0; k < n; k++) { const q = first + k * 2; this.index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
  }
  done(): Mesh { return { data: new Float32Array(this.data), index: new Uint32Array(this.index) }; }
}

/** The blade with its cuts and the collar that holds the wire. Heat runs from the collar to the tip, as in real steel. */
export function blade(depths: number[], heat: number, grown = 1): Mesh {
  const m = new Maker(), T = 0.13, warm = (x: number) => clamp(heat * (1.06 - x / 5.6)), end = Math.max(0.3, LENGTH * grown), xs: number[] = []; for (let x = 0; x < end - 1e-6; x += 0.05) xs.push(x); xs.push(end);
  const ring = (x: number): V[] => {
    const h = edge(x + (LENGTH - end), depths.length ? depths : []), up = grown < 1 ? Math.min(TOP, h) : edge(x, depths), low = LOW + Math.max(0, x + (LENGTH - end) - TIP) * 1; let y = -9; const side = ([[low, T - 0.05], [low + 0.05, T], [-0.33, T], [-0.27, T - 0.065], [-0.13, T - 0.065], [-0.07, T], [up - 0.05, T], [up, T - 0.05]] as [number, number][]).map(([v, z]) => { y = Math.min(up, Math.max(y, v)); return [x, y, z] as V; });
    return [...side, ...[...side].reverse().map(([a, b, c]) => [a, b, -c] as V)];
  };
  let last = ring(xs[0]); for (let i = 1; i < xs.length; i++) { const now = ring(xs[i]), h: [number, number] = [warm(xs[i - 1]), warm(xs[i])]; for (let k = 0; k < now.length; k++) { const j = (k + 1) % now.length; m.quad(last[k], now[k], now[j], last[j], h, 1); } last = now; }
  for (let k = 1; k < last.length / 2; k++) { const o = last.length - 1; m.quad(last[k - 1], last[o - k + 1], last[o - k], last[k], [warm(end), warm(end)], 1); }
  const c = warm(0); m.turn([[0, 0.1], [0.62, 0.1], [0.7, 0.03], [0.7, -0.09], [0.62, -0.16], [0.4, -0.16], [0.36, -0.24], [0.44, -0.3], [0.44, -0.44], [0.38, -0.5], [0.2, -0.56], [0, -0.57]].map(([r, d]) => [r, d] as [number, number]).reverse(), [0, 0, 0], 40, () => c); return m.done();
}

/** Smooths a drawn line, so the wire bends instead of breaking. Gaps between strokes become thin. */
export function smooth(points: { x: number; y: number; start?: boolean }[], heat: number[], parts = 3) {
  const x: number[] = [], y: number[] = [], h: number[] = [], thin: boolean[] = [], n = points.length, at = (i: number) => points[clamp(i, 0, n - 1)];
  const put = (px: number, py: number, warm: number, gap: boolean) => { x.push(px); y.push(py); h.push(warm); thin.push(gap); };
  for (let i = 0; i < n - 1; i++) {
    const p1 = points[i], p2 = points[i + 1]; if (p2.start) { put(p1.x, p1.y, heat[i], false); put(p1.x, p1.y, heat[i], true); put(p2.x, p2.y, heat[i + 1], true); continue; }
    const p0 = p1.start ? p1 : at(i - 1), p3 = at(i + 2).start ? p2 : at(i + 2); for (let k = 0; k < parts; k++) { const t = k / parts, a = t * t, b = a * t, f = (q0: number, q1: number, q2: number, q3: number) => 0.5 * (2 * q1 + (q2 - q0) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * a + (3 * q1 - q0 - 3 * q2 + q3) * b); put(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), mix(heat[i], heat[i + 1], t), false); }
  }
  if (n) { x.push(points[n - 1].x); y.push(points[n - 1].y); h.push(heat[n - 1]); thin.push(false); } return { x, y, heat: h, thin };
}
export type Line = { x: number[]; y: number[]; z: number[]; heat: number[]; r: number[] };
const SIDES = 9;
/** A round wire along a line, with round ends. */
export function wire(l: Line): Mesh {
  const n = l.x.length; if (n < 2) return { data: new Float32Array(0), index: new Uint32Array(0) };
  const rings = n + 4, data = new Float32Array(rings * (SIDES + 1) * STRIDE), index = new Uint32Array((rings - 1) * SIDES * 6); let o = 0, q = 0;
  for (let i = 0; i < rings; i++) {
    const k = clamp(i - 2, 0, n - 1), a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1); let tx = l.x[b] - l.x[a], ty = l.y[b] - l.y[a], tz = l.z[b] - l.z[a]; const len = Math.hypot(tx, ty, tz) || 1; tx /= len; ty /= len; tz /= len;
    let sx = ty, sy = -tx; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl; const ux = -sy * tz, uy = sx * tz, uz = sy * tx - sx * ty, cap = i < 2 ? i - 2 : i >= n + 2 ? i - n - 1 : 0, out = cap ? (Math.abs(cap) === 2 ? 1 : 0.7) * Math.sign(cap) : 0, r = l.r[k] * Math.sqrt(1 - out * out);
    for (let s = 0; s <= SIDES; s++) { const t = (s / SIDES) * Math.PI * 2, c = Math.cos(t), v = Math.sin(t), nx = sx * c + ux * v, ny = sy * c + uy * v, nz = uz * v, w = Math.sqrt(1 - out * out), e = l.r[k] * out; data[o++] = l.x[k] + nx * r + tx * e; data[o++] = l.y[k] + ny * r + ty * e; data[o++] = l.z[k] + nz * r + tz * e; data[o++] = nx * w + tx * out; data[o++] = ny * w + ty * out; data[o++] = nz * w + tz * out; data[o++] = l.heat[k]; data[o++] = 0; }
    if (i) for (let s = 0; s < SIDES; s++) { const p = (i - 1) * (SIDES + 1) + s; index[q++] = p; index[q++] = p + SIDES + 1; index[q++] = p + 1; index[q++] = p + 1; index[q++] = p + SIDES + 1; index[q++] = p + SIDES + 2; }
  }
  return { data, index };
}
/** Bends the drawing into the handle of the key: small enough, and with its right end in the collar. */
export function handle(x: number[], y: number[], size = 3.3): { x: number[]; y: number[]; z: number[] } {
  const x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), k = Math.min(size / Math.max(x1 - x0, 1e-3), size / Math.max(y1 - y0, 1e-3), 3), right = x.indexOf(x1); let walked = 0;
  return { x: x.map((v) => (v - x1) * k - 0.42), y: y.map((v) => (v - y[right]) * k), z: x.map((v, i) => { if (i) walked += Math.hypot(v - x[i - 1], y[i] - y[i - 1]) * k; return Math.sin(walked * 0.55 + 0.4) * 0.24 * clamp((x1 - v) * k * 1.2); }) };
}

/** A pin with a pointed foot, standing on y = 0. */
export function pin(r: number, height: number, foot = true): Mesh { const m = new Maker(); m.turn((foot ? [[0, 0], [0.035, 0], [r, r * 0.75], [r, height - 0.03], [r - 0.03, height], [0, height]] : [[0, 0], [r - 0.03, 0], [r, 0.03], [r, height - 0.03], [r - 0.03, height], [0, height]]) as [number, number][], [0, 0, 0], 20, () => 0, "y"); return m.done(); }
/** A spring of height 1, to be pressed together. */
export function spring(r: number, turns = 7): Mesh { const n = turns * 18, l: Line = { x: [], y: [], z: [], heat: [], r: [] }; for (let i = 0; i <= n; i++) { const a = (i / 18) * Math.PI * 2; l.x.push(Math.cos(a) * r); l.z.push(Math.sin(a) * r); l.y.push(i / n); l.heat.push(0); l.r.push(0.022); } return wire(l); }
/** The cutter: a thin wheel with teeth, around the x axis. */
export function wheel(r = 1.05, teeth = 44): Mesh {
  const m = new Maker(), w = 0.09, at = (k: number, up: number): [number, number] => { const a = (k / teeth) * Math.PI * 2; return [Math.cos(a) * up, Math.sin(a) * up]; };
  for (let k = 0; k < teeth; k++) { const [a0, b0] = at(k, r), [a1, b1] = at(k + 0.62, r - 0.09), [a2, b2] = at(k + 1, r); m.quad([-w, a0, b0], [w, a0, b0], [w, a1, b1], [-w, a1, b1], [0, 0], 0); m.quad([-w, a1, b1], [w, a1, b1], [w, a2, b2], [-w, a2, b2], [0, 0], 0); for (const s of [1, -1]) { const c: V = [w * s, 0, 0], p = [[w * s, a0, b0], [w * s, a1, b1], [w * s, a2, b2]] as V[]; if (s > 0) { m.quad(c, p[0], p[1], p[1], [0, 0], 1); m.quad(c, p[1], p[2], p[2], [0, 0], 1); } else { m.quad(c, p[1], p[0], p[0], [0, 0], 1); m.quad(c, p[2], p[1], p[1], [0, 0], 1); } } }
  m.turn([[0, -0.24], [0.26, -0.24], [0.3, -0.2], [0.3, 0.2], [0.26, 0.24], [0, 0.24]], [0, 0, 0], 28, () => 0.35); return m.done();
}
/** The clear body of the lock: a block, the round core in it, and the shafts for the pins. */
export const LOCK = { x0: 0.12, x1: 7, low: -1.35, high: 2.4, z: 1.2, core: 1 };
export function block(): Mesh {
  const m = new Maker(), { x0, x1, low, high, z } = LOCK, b = 0.08, c = [(x0 + x1) / 2, (low + high) / 2, 0], h = [(x1 - x0) / 2, (high - low) / 2, z];
  const face = (axis: number, s: number) => { const u = (axis + 1) % 3, v = (axis + 2) % 3, p = (a: number, d: number, i: number): V => { const q: V = [0, 0, 0]; q[axis] = c[axis] + s * (h[axis] - i); q[u] = c[u] + a; q[v] = c[v] + d; return q; }, U = h[u] - b, W = h[v] - b, f = [p(-U, -W, 0), p(U, -W, 0), p(U, W, 0), p(-U, W, 0)]; if (s > 0) m.quad(f[0], f[1], f[2], f[3], [0, 0], 0); else m.quad(f[0], f[3], f[2], f[1], [0, 0], 0); };
  for (const a of [0, 1, 2]) for (const s of [1, -1]) face(a, s);
  // Cut edges, where a clear block catches the light.
  for (const a of [0, 1, 2]) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const su of [1, -1]) for (const sv of [1, -1]) { const p = (e: number, k: number): V => { const q: V = [0, 0, 0]; q[a] = c[a] + e * (h[a] - b); q[u] = c[u] + su * (h[u] - (k ? b : 0)); q[v] = c[v] + sv * (h[v] - (k ? 0 : b)); return q; }; if (su * sv > 0) m.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), [1, 1], 0); else m.quad(p(-1, 1), p(1, 1), p(1, 0), p(-1, 0), [1, 1], 0); } }
  for (const a of [1, -1]) for (const d of [1, -1]) for (const e of [1, -1]) { const p = (k: number): V => [0, 1, 2].map((i) => c[i] + [a, d, e][i] * (h[i] - (i === k ? 0 : b))) as V; if (a * d * e > 0) m.quad(p(0), p(1), p(2), p(2), [1, 1], 0); else m.quad(p(0), p(2), p(1), p(1), [1, 1], 0); }
  return m.done();
}
export function core(): Mesh { const m = new Maker(), { x0, x1, core: r } = LOCK; m.turn([[r - 0.05, x0 - 0.02], [r, x0 + 0.04], [r, x1 - 0.04], [r - 0.05, x1 + 0.02]], [0, 0, 0], 64, () => 0); return m.done(); }
export function shafts(): Mesh { const m = new Maker(); for (let i = 0; i < CUTS; i++) m.turn([[0.165, 0.1], [0.165, i === CUTS - 1 ? LOCK.high - 0.1 : 0.98]], [cutAt(i), 0, 0], 16, () => 0, "y"); return m.done(); }
/** A thin ring around the core where the last pin has to split. */
export function band(): Mesh { const m = new Maker(), x = cutAt(CUTS - 1); m.turn([[LOCK.core + 0.012, x - 0.3], [LOCK.core + 0.012, x + 0.3]], [0, 0, 0], 64, () => 0); return m.done(); }
