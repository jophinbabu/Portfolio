import { bodies, CLOSED, cylinderHome, frames, REST, ropes, SHAPES, SPLITS, type Frames, type Pose, type Split } from "./crane.ts";
import { CAUSES, PARTS, type Fault, type Part } from "./machine.ts";
import { add, at, cross, dot, mix, move, mul, Solid, spin, sub, times, unit, type M, type V } from "./solid.ts";

/** Draws the crane like a clear ink drawing: flat colours, thick outlines, thin inner lines. WebGL2 without a library. */
const HEAD = "#version 300 es\nprecision highp float;\n";
const FILL_V = `${HEAD}
uniform mat4 uView, uModel; uniform vec3 uTones[8]; uniform vec3 uPaint, uLight; uniform float uFlat;
in vec3 aPos, aNormal; in float aTone; out vec3 vColor; out vec2 vAt;
void main() {
  vec4 p = uModel * vec4(aPos, 1.); vec3 n = normalize(mat3(uModel) * aNormal); int t = int(aTone + .5); vec3 c = t == 0 ? uPaint : uTones[t]; float d = dot(n, uLight);
  // Three flat steps of light, as a printer would do it.
  c = mix(c * (d > .62 ? vec3(1.) : d > .02 ? vec3(.93, .93, .95) : vec3(.76, .77, .84)), uPaint, uFlat);
  if (uFlat > .5) { p.xyz -= uLight * (p.y / uLight.y); p.y = .02; } vColor = c; vAt = uFlat > .5 ? p.xz : vec2(0.); gl_Position = uView * p;
}`;
const FILL_F = `${HEAD}uniform float uReach; in vec3 vColor; in vec2 vAt; out vec4 color; void main() { if (dot(vAt, vAt) > uReach * uReach) discard; color = vec4(vColor, 1.); }`;
const INK_V = `${HEAD}
uniform mat4 uView, uModel; uniform vec3 uEye; uniform vec2 uScreen, uWide; uniform float uBias;
in vec2 aCorner; in vec3 aA, aB, aN0, aN1; in float aHard;
void main() {
  vec4 a = uModel * vec4(aA, 1.), b = uModel * vec4(aB, 1.); mat3 m = mat3(uModel); vec3 v = uEye - (a.xyz + b.xyz) * .5; float s = dot(m * aN0, v), t = dot(m * aN1, v);
  // A line is drawn where the shape ends for the eye, and thinner where two sides meet in front.
  bool rim = s * t <= 0.; if (!rim && !(aHard > .5 && s > 0.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float w = rim ? uWide.x : uWide.y; vec4 p = uView * a, q = uView * b; vec2 d = (q.xy / q.w - p.xy / p.w) * uScreen; float l = length(d); d = l > .01 ? d / l : vec2(1., 0.);
  vec4 c = aCorner.x < .5 ? p : q; vec2 o = vec2(-d.y, d.x) * aCorner.y * w + d * (aCorner.x * 2. - 1.) * w * .8; c.xy += o / uScreen * c.w; c.z -= uBias * c.w; gl_Position = c;
}`;
const INK_F = `${HEAD}uniform vec3 uInk; out vec4 color; void main() { color = vec4(uInk, 1.); }`;

export const rgb = (hex: string): V => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V;
export const PAINT = { sky: "#8ed4f2", ink: "#15203b", yellow: "#ffc62b", cream: "#fff4d9", red: "#e6332a", sand: "#f6dfa9", under: "#e3bd7a", shade: "#dcbb7c" };
const TONES = [PAINT.yellow, "#27324f", "#a3b4cf", "#c6eefb", PAINT.cream, PAINT.yellow, "#eba51a", PAINT.red].map(rgb);
const INK = rgb(PAINT.ink), SLAB = 7.35, LIGHT = unit([0.24, 1, 0.34]), LENS = 5.1;

type Drawn = { fill: WebGLVertexArrayObject; count: number; ink: WebGLVertexArrayObject; lines: number };
type Program = { id: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
type Item = { part: Part; mesh: Drawn; frame: keyof Frames; place: M; k: number; big: number; high: number; t: number; v: number; to: number; wait: number; slot: number; chance: number; seen: number; show: V; size: number };
export type Label = { part: Part; x: number; y: number; on: number; above: boolean };
export type Stage = { left: number; tall: boolean };

/** Places for parts in the air, across and up, from the middle of the stage. They keep clear of the boom and the hook. */
const WIDE: [number, number][] = [[-0.74, 0.7], [-0.36, 0.74], [-0.8, 0.27], [-0.42, 0.3], [-0.81, -0.14], [0.86, -0.5], [0.84, 0.22], [0.02, 0.76], [-0.88, -0.56]];
const TALL: [number, number][] = [[-0.78, 0.62], [-0.34, 0.68], [-0.78, 0.27], [-0.36, 0.32], [-0.82, -0.07], [0.1, 0.68], [0.05, 0.33], [0.54, 0.71], [-0.8, -0.68]];

export class Scene {
  private gl: WebGL2RenderingContext; private canvas: HTMLCanvasElement; private fill: Program; private ink: Program;
  private parts: { frame: keyof Frames; mesh: Drawn }[] = []; private items: Item[] = []; private slab: Drawn; private under: Drawn; private strokes: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer };
  private view: M = new Float32Array(16); private eye: V = [0, 0, 0]; private right: V = [1, 0, 0]; private up: V = [0, 1, 0]; private back: V = [0, 0, 1]; private dist = 60; private half: [number, number] = [8, 8];
  private pose: Pose = { ...REST }; private split: Split = { ...CLOSED }; private splitTo: Split = { ...CLOSED }; private frame = 0; private last = 0; private time = 0; private sharp = 2; private slow = 0;
  private acting: { fault: Fault; from: number } | null = null; private found: Part | null = null; private ring = 0; private yaw = 0.44; private yawTo = 0.44; private swing = 0;
  private flat = new Float32Array(13 * 400);
  calm = false; stage: Stage = { left: 0, tall: false };
  onLabels: (labels: Label[], cabin: [number, number]) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    this.fill = this.program(FILL_V, FILL_F, ["aPos", "aNormal", "aTone"]); this.ink = this.program(INK_V, INK_F, ["aCorner", "aA", "aB", "aN0", "aN1", "aHard"]);
    this.parts = bodies().map((b) => ({ frame: b.frame, mesh: this.mesh(b.solid) }));
    this.items = PARTS.map((part) => { const s = SHAPES[part](); return { part, mesh: this.mesh(s.solid), frame: s.frame, place: s.place, k: s.k, big: s.big ?? 1, high: s.high ?? 0.85, t: 0, v: 0, to: 0, wait: 0, slot: 0, chance: 0, seen: 0, show: [0, 0, 0], size: 1 }; });
    const upright = spin("x", -Math.PI / 2);
    this.slab = this.mesh(new Solid().round(SLAB, SLAB, -0.3, 0, 0, upright, 72)); this.under = this.mesh(new Solid().round(SLAB * 0.93, SLAB, -0.75, -0.3, 0, upright, 72));
    const buffer = gl.createBuffer()!; this.strokes = { vao: this.lines(buffer), buffer };
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, this.flat.byteLength, gl.DYNAMIC_DRAW);
  }

  private program(v: string, f: string, names: string[]): Program {
    const gl = this.gl, id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
      gl.attachShader(id, s);
    }
    names.forEach((n, i) => gl.bindAttribLocation(id, i, n)); gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Link error");
    const found = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private lines(buffer: WebGLBuffer) {
    const gl = this.gl, vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [3, 3, 3, 3, 1].reduce((from, size, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, size, gl.FLOAT, false, 52, from); gl.vertexAttribDivisor(i + 1, 1); return from + size * 4; }, 0);
    gl.bindVertexArray(null); return vao;
  }
  private mesh(solid: Solid): Drawn {
    const gl = this.gl, { pos, normal, tone, line } = solid.build(), fill = gl.createVertexArray()!;
    gl.bindVertexArray(fill);
    ([[pos, 3], [normal, 3], [tone, 1]] as const).forEach(([d, size], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0); });
    const buffer = gl.createBuffer()!, ink = this.lines(buffer); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(line), gl.STATIC_DRAW);
    return { fill, count: pos.length / 3, ink, lines: line.length / 13 };
  }

  private camera(aspect: number) {
    const { left, tall } = this.stage, pitch = 0.27, yaw = this.yaw, cp = Math.cos(pitch), free = 1 - left, wide = aspect * free, lift = this.split.upper + this.split.boom * 1.2, aim: V = [0, (tall ? 6.1 : 4.5) + lift * 0.5, 0];
    this.dist = LENS * Math.max((tall ? 8.2 : 7.95) + lift * 0.5, (tall ? 8.1 : 9.2) / wide); this.half = [(this.dist / LENS) * wide, this.dist / LENS];
    const z: V = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], x = unit(cross([0, 1, 0], z)), y = cross(z, x), eye = add(aim, mul(z, this.dist)), v = this.view, near = this.dist - 22, far = this.dist + 26, a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
    for (let i = 0; i < 3; i++) { v[i * 4] = (x[i] * LENS) / aspect - left * z[i]; v[i * 4 + 1] = y[i] * LENS; v[i * 4 + 2] = z[i] * a; v[i * 4 + 3] = -z[i]; }
    v[12] = (-dot(x, eye) * LENS) / aspect + left * dot(z, eye); v[13] = -dot(y, eye) * LENS; v[14] = -dot(z, eye) * a + b; v[15] = dot(z, eye);
    this.eye = eye; this.right = x; this.up = y; this.back = z; this.aim = aim;
  }
  private aim: V = [0, 5, 0];
  /** A point in the air in front of the crane, given across and up on the stage. */
  private air(u: number, w: number): V { const d = 5, k = (this.dist - d) / this.dist; return add(add(this.aim, mul(this.back, d)), add(mul(this.right, u * this.half[0] * k), mul(this.up, w * this.half[1] * k))); }
  private spot(p: V): [number, number] { const v = this.view, w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15], x = (v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / w, y = (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / w; return [((x + 1) / 2) * this.canvas.clientWidth, ((1 - y) / 2) * this.canvas.clientHeight]; }

  /** Lets the crane show its fault. Every possible part gets its own place in the air. */
  act(fault: Fault) {
    this.acting = { fault, from: this.time }; this.found = null; this.splitTo = { ...CLOSED };
    const list = this.items.filter((i) => CAUSES[fault][i.part]), slots = this.stage.tall ? TALL : WIDE, f = frames(REST, { ...CLOSED, ...SPLITS[fault] });
    this.camera(this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
    const home = list.map((i) => this.homeOf(i, f)), away = (i: number, slot: number) => Math.hypot(...sub(this.air(...slots[slot]), home[i])), order = [...slots.keys()].sort((a, b) => this.rank(list.length, a) - this.rank(list.length, b)).slice(0, list.length);
    // Short lines that do not cross: swap two places as long as that makes the way home shorter.
    for (let again = true; again;) { again = false; for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length; b++) if (away(a, order[b]) + away(b, order[a]) < away(a, order[a]) + away(b, order[b]) - 1e-6) { [order[a], order[b]] = [order[b], order[a]]; again = true; } }
    list.forEach((item, i) => { item.slot = order[i]; });
    for (const i of this.items) { i.to = 0; i.chance = 0; }
    this.wake();
  }
  private rank(n: number, slot: number) { const order = n <= 4 ? [0, 3, 2, 6, 5, 1, 4, 7, 8] : n <= 6 ? [0, 1, 2, 3, 6, 5, 4, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]; return order.indexOf(slot); }
  /** Parts with a chance fly out, all others go home. */
  suspects(list: { part: Part; chance: number }[], clear: number) {
    this.found = null; if (this.acting) this.splitTo = { ...CLOSED, ...SPLITS[this.acting.fault] };
    let k = 0;
    for (const item of this.items) { const s = list.find((l) => l.part === item.part), out = s && s.chance >= clear ? 1 : 0; item.chance = s?.chance ?? 0; if (out !== item.to) { item.to = out; item.wait = this.calm ? 0 : k++ * 0.07; } }
    this.wake();
  }
  /** One part stays, everything else closes again. */
  guilty(part: Part) { this.found = part; this.splitTo = { ...CLOSED }; for (const i of this.items) { i.to = i.part === part ? 1 : 0; i.wait = 0; } this.wake(); }
  rest() { this.found = null; this.acting = null; this.splitTo = { ...CLOSED }; for (const i of this.items) i.to = 0; this.wake(); }
  turnBy(d: number) { this.yawTo = Math.max(-0.5, Math.min(1.15, this.yawTo + d)); this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  /** The pose while the crane shows what is wrong. */
  private symptom(): Pose {
    const a = this.acting; if (!a) return REST;
    const t = this.calm ? 9 : this.time - a.from, go = (d: number) => { const k = Math.max(0, Math.min(1, t / d)); return k * k * (3 - 2 * k); };
    switch (a.fault) {
      case "hookStuck": return { ...REST, rope: REST.rope - (t < 2.4 ? 0.5 * Math.max(0, Math.sin(t * 7.8)) ** 3 : 0) };
      case "hookDrops": return { ...REST, rope: REST.rope + 1.35 * go(2.4) };
      case "boomSinks": return { ...REST, luff: REST.luff - 0.15 * go(2.4) };
      case "boomShakes": return { ...REST, reach: REST.reach + 0.7 * go(2.4) + (t < 2.4 ? 0.09 * Math.sin(t * 34) : 0), luff: REST.luff - 0.12 * go(2.4) + (t < 2.4 ? 0.007 * Math.sin(t * 41) : 0) };
      case "slow": return { ...REST, turn: 0.16 * go(5) };
      case "noTurn": return { ...REST, turn: t < 2.4 ? 0.055 * Math.sin(t * 11) * (1 - t / 2.4) : 0 };
      case "legSinks": return { ...REST, tilt: 0.085 * go(2.2), leg: go(2.2) };
      default: return REST;
    }
  }
  private homeOf(item: Item, f: Frames): V { return item.part === "boomCylinder" ? at(cylinderHome(f), [0, 0, 0]) : at(times(f[item.frame], item.place), [0, 0, 0]); }

  private tick = (now: number) => {
    this.frame = 0;
    const gap = now - this.last, dt = Math.min(0.05, gap / 1000); this.last = now; this.time += dt;
    const soft = (a: number, b: number, tau: number) => (this.calm ? b : a + (b - a) * (1 - Math.exp(-dt / tau)));
    let busy = !!this.acting && this.time - this.acting.from < 5.2;
    const want = this.symptom(), p = this.pose, keys = Object.keys(p) as (keyof Pose)[];
    for (const k of keys) { p[k] = this.acting && this.time - this.acting.from < 5 ? soft(p[k], want[k], 0.03) : soft(p[k], want[k], 0.35); if (Math.abs(p[k] - want[k]) > 0.002) busy = true; }
    for (const k of Object.keys(this.split) as (keyof Split)[]) { this.split[k] = soft(this.split[k], this.splitTo[k], 0.28); if (Math.abs(this.split[k] - this.splitTo[k]) > 0.004) busy = true; }
    this.yaw = soft(this.yaw, this.yawTo, 0.1); if (Math.abs(this.yaw - this.yawTo) > 0.001) busy = true;
    this.ring = soft(this.ring, this.found ? 1 : 0, 0.2); if (this.ring > 0.01 && this.ring < 0.99) busy = true;
    for (const i of this.items) {
      if (i.wait > 0) { i.wait -= dt; busy = true; continue; }
      if (this.calm) { i.t = i.to; i.v = 0; } else { const n = 3, h = dt / n; for (let s = 0; s < n; s++) { i.v += ((i.to - i.t) * 58 - i.v * (i.to ? 10.5 : 13)) * h; i.t += i.v * h; } }
      if (!i.to && i.t < 0) { i.t = 0; i.v = 0; }
      i.seen = soft(i.seen, i.chance, 0.18);
      if (i.t > 0.001 || i.to) busy = true;
    }
    if (busy && !this.calm) this.swing += dt;
    this.slow = busy && gap > 42 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 24 && this.sharp > 0.8) { this.sharp = Math.max(0.8, Math.min(this.sharp, window.devicePixelRatio || 1) * 0.8); this.slow = 0; }
    this.draw();
    const moving = busy && !(this.calm && this.items.every((i) => i.t === i.to));
    if (moving && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private color(chance: number): V { const k = Math.min(1, Math.max(0, chance) ** 0.72 * 1.1); return k < 0.5 ? mix(rgb(PAINT.cream), rgb("#ffb59b"), k * 2) : mix(rgb("#ffb59b"), rgb(PAINT.red), k * 2 - 1); }
  private stroke(list: V[][], color: V, wide: number, front: boolean) {
    const gl = this.gl, d = this.flat; let n = 0;
    for (const line of list) for (let i = 0; i < line.length - 1 && n < 399; i++, n++) d.set([...line[i], ...line[i + 1], ...this.back, ...mul(this.back, -1), 1], n * 13);
    if (!n) return;
    gl.useProgram(this.ink.id); gl.bindBuffer(gl.ARRAY_BUFFER, this.strokes.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 13); gl.bindVertexArray(this.strokes.vao);
    gl.uniformMatrix4fv(this.ink.at("uModel"), false, move([0, 0, 0])); gl.uniform3fv(this.ink.at("uInk"), color); gl.uniform2f(this.ink.at("uWide"), wide, wide);
    if (front) gl.disable(gl.DEPTH_TEST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.enable(gl.DEPTH_TEST);
  }

  private draw() {
    const { gl, canvas } = this, ratio = Math.min(this.sharp, window.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio)), sky = rgb(PAINT.sky);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.camera(w / h);
    const f = frames(this.pose, this.split), thick = Math.max(1.1, Math.min(2.4, h / 420)) * 1.02;
    gl.viewport(0, 0, w, h); gl.clearColor(sky[0], sky[1], sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

    // Where every part is right now: at home, on its way, or in the air.
    const list = this.items.map((i) => {
      const long = i.part === "boomCylinder", home = long ? cylinderHome(f) : times(f[i.frame], i.place), alone = this.found === i.part, slot: [number, number] = alone ? (this.stage.tall ? [-0.5, 0.62] : [-0.62, 0.62]) : (this.stage.tall ? TALL : WIDE)[i.slot];
      const t = i.t, s = Math.max(0, Math.min(1, t)), n = this.items.filter((o) => o.to).length, bob = this.calm ? 0 : Math.sin(this.swing * 1.3 + i.slot * 1.7) * 0.012, target = this.air(slot[0], slot[1] + bob), start: V = [home[12], home[13], home[14]];
      i.show = alone || i.to === 0 ? (i.show[0] || i.show[1] ? mix(i.show, target, this.calm || !alone ? (alone ? 1 : 0) : 0.12) : target) : target;
      const p = add(mix(start, i.show, t), mul(this.up, Math.sin(s * Math.PI) * 0.9)), out = this.half[1] * (this.stage.tall ? (n > 6 ? 0.078 : 0.088) : n > 6 ? 0.108 : 0.122) * i.big * (1 + 0.35 * i.seen);
      i.size += ((alone ? out * 1.75 : out) - i.size) * (this.calm || i.t < 0.05 ? 1 : 0.14);
      const k0 = long ? Math.hypot(home[0], home[1], home[2]) : i.k, k = k0 + (i.size - k0) * s, face = times(spin("y", this.yaw - 0.55 + (this.calm ? 0 : (alone ? this.swing * 0.8 : Math.sin(this.swing * 0.5 + i.slot) * 0.35))), spin("x", 0.22)), m = new Float32Array(16);
      for (let c = 0; c < 3; c++) { const a = unit([home[c * 4], home[c * 4 + 1], home[c * 4 + 2]]), b: V = [face[c * 4], face[c * 4 + 1], face[c * 4 + 2]], q = unit(mix(a, b, s)); for (let r = 0; r < 3; r++) m[c * 4 + r] = q[r] * k; }
      m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
      return { item: i, m, home: start, p, k, s, paint: mix(rgb(PAINT.yellow), this.color(i.seen), Math.min(1, s * 1.6)) };
    });

    gl.useProgram(this.fill.id); gl.uniformMatrix4fv(this.fill.at("uView"), false, this.view); gl.uniform3fv(this.fill.at("uTones"), TONES.flat()); gl.uniform3fv(this.fill.at("uLight"), LIGHT); gl.uniform1f(this.fill.at("uReach"), SLAB - 0.05);
    gl.useProgram(this.ink.id); gl.uniformMatrix4fv(this.ink.at("uView"), false, this.view); gl.uniform3fv(this.ink.at("uEye"), this.eye); gl.uniform2f(this.ink.at("uScreen"), w, h);
    const flat = (mesh: Drawn, m: M, paint: V, shadow = 0) => { gl.uniformMatrix4fv(this.fill.at("uModel"), false, m); gl.uniform3fv(this.fill.at("uPaint"), paint); gl.uniform1f(this.fill.at("uFlat"), shadow); gl.bindVertexArray(mesh.fill); gl.drawArrays(gl.TRIANGLES, 0, mesh.count); };
    const outline = (mesh: Drawn, m: M, k = 1) => { gl.uniformMatrix4fv(this.ink.at("uModel"), false, m); gl.uniform2f(this.ink.at("uWide"), thick * k, thick * 0.55 * k); gl.bindVertexArray(mesh.ink); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, mesh.lines); };
    const still = move([0, 0, 0]), shade = rgb(PAINT.shade);
    gl.useProgram(this.fill.id); flat(this.slab, still, rgb(PAINT.sand)); flat(this.under, still, rgb(PAINT.under));
    gl.disable(gl.CULL_FACE); for (const b of this.parts) flat(b.mesh, f[b.frame], shade, 1); for (const l of list) if (l.s > 0.02) flat(l.item.mesh, l.m, shade, 1); gl.enable(gl.CULL_FACE);
    for (const b of this.parts) flat(b.mesh, f[b.frame], TONES[5]); for (const l of list) flat(l.item.mesh, l.m, l.paint);
    gl.useProgram(this.ink.id); gl.uniform1f(this.ink.at("uBias"), 0.0006); gl.uniform3fv(this.ink.at("uInk"), INK);
    outline(this.slab, still); outline(this.under, still); for (const b of this.parts) outline(b.mesh, f[b.frame]); for (const l of list) if (l.s < 0.05) outline(l.item.mesh, l.m, 0.8);
    this.stroke(ropes(f), INK, thick * 0.8, false);

    // The way home of each part, as a broken line.
    const dashes: V[][] = [], round: V[][] = [];
    for (const l of list) if (l.s > 0.15) {
      const way = sub(l.home, l.p), long = Math.hypot(...way), from = Math.min(0.9, (l.k * 0.75) / long), n = Math.max(3, Math.round(long / 0.42));
      for (let i = 0; i < n; i++) { const a = from + ((1 - from) * i) / n, b = from + ((1 - from) * (i + 0.55)) / n; dashes.push([add(l.p, mul(way, a)), add(l.p, mul(way, b))]); }
      if (this.found === l.item.part) { const r = 0.85 * this.ring * (1 + (1 - this.ring) * 2), c: V[] = []; for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI * 2; c.push(add(l.home, add(mul(this.right, Math.cos(a) * r), mul(this.up, Math.sin(a) * r)))); } round.push(c); }
    }
    this.stroke(dashes, INK, thick * 0.6, true); if (this.found) this.stroke(round, rgb(PAINT.red), thick * 1.7, true);
    gl.useProgram(this.fill.id); for (const l of list) if (l.s >= 0.05) flat(l.item.mesh, l.m, l.paint);
    gl.useProgram(this.ink.id); gl.uniform3fv(this.ink.at("uInk"), INK); for (const l of list) if (l.s >= 0.05) outline(l.item.mesh, l.m, 1.05);
    gl.bindVertexArray(null);

    this.onLabels(list.filter((l) => l.s > 0.02).map((l) => { const side = this.spot(l.home)[1] < this.spot(l.p)[1] ? -1 : 1, [x, y] = this.spot(add(l.p, mul(this.up, side * l.k * l.item.high))); return { part: l.item.part, x, y, above: side > 0, on: l.item.to ? Math.max(0, Math.min(1, (l.s - 0.6) * 3)) : 0 }; }), this.spot(at(f.cabin, [1, 2.2, 1.2])));
  }
}
