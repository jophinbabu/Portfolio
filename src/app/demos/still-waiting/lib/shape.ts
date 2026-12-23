/** Builds toy-like shapes out of triangles. */
export type V = [number, number, number];
export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => k * k * (3 - 2 * k);
export const STRIDE = 14;
type Look = { /** 0 is painted, 1 comes from the painted sheet, 2 from the doctor's screen. */ sheet?: number; /** Shines by itself, 0 to 1. */ glow?: number };

export class Maker {
  data: number[] = []; index: number[] = [];
  /** The room whose lamp lights this part. */ room = 0;
  /** Parts get a little darker towards this floor. */ floor: number | null = null;
  private point(p: V, n: V, c: V, look: Look = {}, u = 0, v = 0) {
    const k = this.floor === null ? 1 : mix(0.74, 1, ease(clamp((p[1] - this.floor) / 0.5)));
    this.data.push(...p, ...n, c[0] * k, c[1] * k, c[2] * k, look.glow ?? 0, u, v, look.sheet ?? 0, this.room); return this.data.length / STRIDE - 1;
  }
  /** A box with soft edges. `at` is the middle of its lower side. */
  box(at: V, size: V, color: string, r = 0.03, look: Look = {}) {
    const c = rgb(color), half = size.map((s) => s / 2 - r) as V, mid: V = [at[0], at[1] + size[1] / 2, at[2]], steps = r > 0.05 ? 3 : 2, rows: number[][] = [];
    // The corners of a ball, pushed apart. The gaps between them become the flat sides.
    const lat: [number, number][] = [], lon: [number, number, number][] = [];
    for (const s of [1, -1]) for (let i = 0; i <= steps; i++) lat.push([s > 0 ? Math.PI / 2 - (i / steps) * (Math.PI / 2) : -(i / steps) * (Math.PI / 2), s]);
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => { for (let i = 0; i <= steps; i++) lon.push([(q + i / steps) * (Math.PI / 2), sx, sz]); });
    for (const [a, sy] of lat) rows.push(lon.map(([b, sx, sz]) => { const n: V = [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; return this.point([mid[0] + sx * half[0] + n[0] * r, mid[1] + sy * half[1] + n[1] * r, mid[2] + sz * half[2] + n[2] * r], n, c, look); }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < lon.length; i++) { const k = (i + 1) % lon.length; this.index.push(rows[j][i], rows[j][k], rows[j + 1][i], rows[j + 1][i], rows[j][k], rows[j + 1][k]); }
    for (const row of [rows[0], rows[rows.length - 1]]) { const q = [0, 1, 2, 3].map((k) => row[k * (steps + 1)]); this.index.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  /** Turns an outline of [radius, height] around a line. Colors can change along the way. */
  turn(at: V, axis: "x" | "y" | "z", line: [number, number, string?][], color: string, n = 18, look: Look = {}) {
    let c = rgb(color); const put = (r: number, d: number, a: number): V => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return axis === "y" ? [at[0] + x, at[1] + d, at[2] + y] : axis === "x" ? [at[0] + d, at[1] + x, at[2] + y] : [at[0] + x, at[1] + y, at[2] + d]; };
    const slope = line.slice(1).map((b, i) => { const a = line[i], dr = b[0] - a[0], dd = b[1] - a[1], l = Math.hypot(dr, dd) || 1; return [dd / l, -dr / l]; });
    for (let i = 0; i < line.length - 1; i++) {
      if (line[i][2]) c = rgb(line[i][2]!);
      // Neighbours that bend only a little share a soft edge.
      const soft = (k: number, o: number) => { const a = slope[k], b = slope[o]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.55) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; }, n0 = soft(i, i - 1), n1 = soft(i, i + 1), first = this.data.length / STRIDE;
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, dir = ([r, d]: number[]): V => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return axis === "y" ? [x, d, y] : axis === "x" ? [d, x, y] : [x, y, d]; }; this.point(put(line[i][0], line[i][1], a), dir(n0), c, look); this.point(put(line[i + 1][0], line[i + 1][1], a), dir(n1), c, look); }
      for (let k = 0; k < n; k++) { const q = first + k * 2; this.index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
  }
  /** A ball, or a part of one from angle `a0` to `a1`, tilted back by `tilt`. */
  ball(at: V, r: number | V, color: string, a0 = 0, a1 = Math.PI, tilt = 0, n = 16, look: Look = {}) {
    const c = rgb(color), s: V = typeof r === "number" ? [r, r, r] : r, rows = Math.max(3, Math.round(((a1 - a0) / Math.PI) * n * 0.6)), first = this.data.length / STRIDE, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = mix(a0, a1, j / rows), b = (i / n) * Math.PI * 2, x = Math.sin(a) * Math.cos(b), y0 = Math.cos(a), z0 = Math.sin(a) * Math.sin(b), y = y0 * ct + z0 * st, z = -y0 * st + z0 * ct, m = [x / s[0], y / s[1], z / s[2]], l = Math.hypot(...m); this.point([at[0] + x * s[0], at[1] + y * s[1], at[2] + z * s[2]], [m[0] / l, m[1] / l, m[2] / l], c, look); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = first + j * (n + 1) + i; this.index.push(q, q + 1, q + n + 1, q + n + 1, q + 1, q + n + 2); }
  }
  /** Part of a ring in the picture plane. */
  ring(at: V, R: number, r: number, a0: number, a1: number, color: string, steps = 14, n = 8, flat = false) {
    const c = rgb(color), first = this.data.length / STRIDE;
    for (let i = 0; i <= steps; i++) { const a = mix(a0, a1, i / steps), x = Math.cos(a), y = Math.sin(a); for (let k = 0; k <= n; k++) { const b = (k / n) * Math.PI * 2, o = Math.cos(b), z = Math.sin(b), q = R + r * o; this.point(flat ? [at[0] + x * q, at[1] + r * z, at[2] + y * q] : [at[0] + x * q, at[1] + y * q, at[2] + r * z], flat ? [x * o, z, y * o] : [x * o, y * o, z], c); } }
    for (let i = 0; i < steps; i++) for (let k = 0; k < n; k++) { const q = first + i * (n + 1) + k; this.index.push(q, q + 1, q + n + 1, q + n + 1, q + 1, q + n + 2); }
  }
  /** A flat piece with four corners: lower left, lower right, upper left, upper right. `uv` is its part of the painted sheet. */
  panel(corners: [V, V, V, V], normal: V, color: string, look: Look = {}, uv: [number, number, number, number] = [0, 0, 1, 1]) { const c = rgb(color), q = corners.map((p, i) => this.point(p, normal, c, look, i % 2 ? uv[2] : uv[0], i > 1 ? uv[3] : uv[1])); this.index.push(q[0], q[1], q[2], q[2], q[1], q[3]); }
  /** A round stick between two points. */
  stick(a: V, b: V, r: number, color: string, n = 8, look: Look = {}) {
    const c = rgb(color), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map((x) => x / l) as V, h: V = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cross = (p: V, q: V): V => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], u0 = cross(h, w), ul = Math.hypot(...u0), u = u0.map((x) => x / ul) as V, v = cross(w, u), first = this.data.length / STRIDE;
    for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2, m = [0, 1, 2].map((i) => u[i] * Math.cos(t) + v[i] * Math.sin(t)) as V; for (const e of [a, b]) this.point([e[0] + m[0] * r, e[1] + m[1] * r, e[2] + m[2] * r], m, c, look); }
    for (let k = 0; k < n; k++) { const q = first + k * 2; this.index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  }
}
