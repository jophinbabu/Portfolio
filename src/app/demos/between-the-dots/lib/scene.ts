import type { Finding, Zone } from "./rule.ts";
import { band, town, van, type Solid } from "./solid.ts";
import { between, type Piece, type Sample } from "./trip.ts";
import { placeOn, SCHOOL, TOWN } from "./world.ts";

/**
 * A small WebGL2 scene without a library. The ground is a map in metres and the height is the speed.
 * The trip becomes a glass tube as thick as the margin, and "too fast in this zone" becomes a block in the air.
 */
const UP = 2, TOP = 33, LENS = 2.5, NEAR = 20, FAR = 4000;
const HEAD = "#version 300 es\nprecision highp float;\n";
const HAZE = "uniform vec3 uHaze; vec3 hazy(vec3 c, vec3 p) { return mix(c, uHaze, smoothstep(190., 400., length(p.xz * vec2(.92, 1.2)))); }\n";
const SOLID_V = `${HEAD}uniform mat4 uView; uniform mat4 uPlace; uniform vec3 uSun; uniform float uFlat; in vec3 aPos, aNormal, aTone; out vec3 vN, vP, vTone;
void main() { vec4 p = uPlace * vec4(aPos, 1.); if (uFlat > 0.) p.xyz -= uSun * (p.y / uSun.y); vP = p.xyz; vN = mat3(uPlace) * aNormal; vTone = aTone; gl_Position = uView * p; }`;
const SOLID_F = `${HEAD}${HAZE}uniform vec3 uSun; uniform float uFlat; in vec3 vN, vP, vTone; out vec4 color;
void main() { if (uFlat > 0.) { float a = .34 * (1. - smoothstep(190., 330., length(vP.xz))); color = vec4(vec3(.01, .12, .14) * a, a); return; }
  float l = .62 + .46 * max(dot(normalize(vN), uSun), 0.) + .10 * max(vN.y, 0.); color = vec4(hazy(vTone * l, vP), 1.); }`;
const FLAT_V = `${HEAD}uniform mat4 uView; in vec3 aPos; out vec3 vP; void main() { vP = aPos; gl_Position = uView * vec4(aPos, 1.); }`;
const FLAT_F = `${HEAD}${HAZE}uniform vec4 uTone; uniform float uRise, uFrom; in vec3 vP; out vec4 color;
void main() { float a = uTone.a * (1. - smoothstep(190., 400., length(vP.xz * vec2(.92, 1.2)))); if (uRise > 0.) a = uTone.a * pow(1. - clamp((vP.y - uFrom) / uRise, 0., 1.), 1.25); color = vec4(uTone.rgb * a, a); }`;
const TUBE_V = `${HEAD}uniform mat4 uView; uniform float uMix, uGrow; in vec3 aOld, aNew, aAcross; in vec4 aSize; in float aState; out vec3 vN, vP; out float vState, vThick;
void main() { vec3 c = mix(aOld, aNew, uMix); vec2 r = mix(aSize.xy, aSize.zw, uMix) * uGrow; float across = length(aAcross.xz);
  vP = c + vec3(aAcross.x * r.x, aAcross.y * r.y, aAcross.z * r.x); vN = normalize(vec3(aAcross.x * r.y, aAcross.y * r.x, aAcross.z * r.y) + 1e-5); vState = aState; vThick = r.x; gl_Position = uView * vec4(vP, 1.); }`;
const TUBE_F = `${HEAD}uniform vec3 uEye, uClear, uDoubt, uProof, uSun; in vec3 vN, vP; in float vState, vThick; out vec4 color;
void main() { vec3 eye = normalize(uEye - vP), n = normalize(vN); float face = abs(dot(n, eye)), rim = pow(1. - face, 2.2);
  float doubt = smoothstep(.25, .75, vState) * (1. - smoothstep(1.25, 1.75, vState)), proof = smoothstep(1.25, 1.75, vState);
  vec3 c = mix(mix(uClear, uDoubt, doubt), uProof, proof); float shine = pow(max(dot(reflect(-eye, dot(n, eye) < 0. ? -n : n), uSun), 0.), 40.);
  float a = clamp(.13 + .16 * doubt + .34 * proof + rim * (.62 + .2 * proof) + .5 * (1. - smoothstep(.2, 1.4, vThick)), 0., 1.); a = min(1., a + shine * .6); color = vec4((c + shine * .8) * a, a); }`;
const DOT_V = `${HEAD}uniform mat4 uView; uniform vec2 uScreen; uniform float uNow, uFall, uGrow; in vec3 aPos; in vec2 aCorner; in vec2 aKind; out vec2 vAt; out float vKind, vA;
void main() { float gone = max(0., 1. - aKind.x); vec3 p = aPos; float wait = clamp(uFall * 1.5 - fract(aKind.y * 7.31) * .5, 0., 1.); p.y = mix(p.y, .6, gone * wait * wait); vec4 q = uView * vec4(p, 1.);
  float born = step(aKind.y, uNow); float px = (gone > .5 ? 3.1 : mix(3.1, aKind.x > 1.5 ? 6.8 : 5.6, uGrow)) * born; vAt = aCorner; vKind = aKind.x; vA = 1. - gone * smoothstep(.72, 1., wait);
  gl_Position = q + vec4(aCorner * px * 2. / uScreen * q.w, 0., 0.); }`;
const DOT_F = `${HEAD}uniform vec3 uClear, uDoubt; in vec2 vAt; in float vKind, vA; out vec4 color;
void main() { float r = length(vAt); float a = (1. - smoothstep(.82, 1., r)) * vA; if (a <= 0.) discard; vec3 c = vKind > 1.5 ? uDoubt : vec3(1.); c *= .78 + .3 * (1. - smoothstep(0., 1.1, length(vAt - vec2(-.35, .4)))); color = vec4(c * a, a); }`;
const LINE_V = `${HEAD}uniform mat4 uView; uniform vec2 uScreen; uniform float uWide; in vec3 aPos, aOther; in vec2 aEdge; in float aTime; out float vTime, vEdge;
void main() { vec4 a = uView * vec4(aPos, 1.), b = uView * vec4(aOther, 1.); vec2 d = (b.xy / b.w - a.xy / a.w) * uScreen * aEdge.y; d = length(d) < 1e-4 ? vec2(1., 0.) : normalize(d);
  gl_Position = a + vec4(vec2(-d.y, d.x) * aEdge.x * uWide / uScreen * a.w, 0., 0.); vTime = aTime; vEdge = aEdge.x; }`;
const LINE_F = `${HEAD}uniform vec4 uTone; uniform float uUntil; in float vTime, vEdge; out vec4 color;
void main() { if (vTime > uUntil) discard; float a = uTone.a * (1. - smoothstep(.6, 1., abs(vEdge))); color = vec4(uTone.rgb * a, a); }`;

type Program = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number };
type V = [number, number, number];
export const PAINT = { page: "#0f4a50", clear: "#e6fff6", doubt: "#ffbe3d", proof: "#ff6350" };
const rgb = (hex: string): V => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V;
const T = {
  page: rgb(PAINT.page), ground: rgb("#1c666b"), road: rgb("#0a353b"), dash: rgb("#cfe6de"), paint: rgb("#a4442f"), wall: rgb("#7fb0ab"), roof: rgb("#93c0b8"), glass: rgb("#2b7076"),
  leaf: rgb("#3c8a80"), trunk: rgb("#4c8580"), white: [1, 1, 1] as V, clear: rgb(PAINT.clear), doubt: rgb(PAINT.doubt), proof: rgb(PAINT.proof), van: rgb("#fffaf0"), dark: rgb("#0b2b30"),
};
const SUN: V = (() => { const v = [-0.52, 0.74, 0.43], l = Math.hypot(...v); return v.map((n) => n / l) as V; })();
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const STILL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const lift = (s: { x: number; y: number; v: number }): V => [s.x, s.v * UP, -s.y];
/** Where the van is on a line of pieces at one moment. */
export function sampleAt(line: Piece[], t: number): { at: Sample; margin: Piece["margin"] } {
  let p = line[0];
  for (const q of line) if (q.a.t <= t) p = q; else break;
  return { at: between(p.a, p.b, Math.min(p.b.t, Math.max(p.a.t, t))), margin: p.margin };
}

export type Trip = { raw: Sample[]; sent: Set<number>; extra: Set<number>; line: Piece[]; finding: Finding };
type Spot = { x: number; y: number };
export type Labels = { block: Spot; van: Spot & { kmh: number; on: boolean } };
const DRIVE = 3800, FALL = 1000, GROW = 800, MORPH = 750;

export class Scene {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  readonly calm: boolean;
  private solid: Program; private flat: Program; private glass: Program; private dot: Program; private wire: Program;
  private houses: Mesh; private car: Mesh; private ground: Mesh; private road: Mesh; private dashes: Mesh; private red: Mesh;
  private rim: Mesh | null = null; private block: Mesh | null = null; private edges: Mesh | null = null;
  private tube: Mesh | null = null; private dots: Mesh | null = null; private posts: Mesh | null = null; private thread: Mesh | null = null;
  private trip: Trip | null = null; private limit = 40; private zone: Zone | null = null;
  private frame = 0; private began = 0; private stage: "none" | "drive" | "fall" | "grow" | "rest" = "none";
  private grow = 1; private morph = 1; private morphFrom = 0; private now = 0; private fall = 0; private open = 0; private openTo = 0; private last = 0; private hot = 0;
  private cursor: number | null = null; private live = false; private noted = 0;
  private yaw = -0.42; private pitch = 0.3; private whole = false; private cam: { aim: V; dist: number } | null = null; private view = new Float32Array(16); private eye: V = [0, 0, 0];
  onReady: () => void = () => {};
  onLabels: (l: Labels) => void = () => {};

  constructor(canvas: HTMLCanvasElement, calm: boolean) {
    this.canvas = canvas; this.calm = calm;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    this.solid = this.program(SOLID_V, SOLID_F, ["aPos", "aNormal", "aTone"]);
    this.flat = this.program(FLAT_V, FLAT_F, ["aPos"]);
    this.glass = this.program(TUBE_V, TUBE_F, ["aOld", "aNew", "aAcross", "aSize", "aState"]);
    this.dot = this.program(DOT_V, DOT_F, ["aPos", "aCorner", "aKind"]);
    this.wire = this.program(LINE_V, LINE_F, ["aPos", "aOther", "aEdge", "aTime"]);
    this.houses = this.body(town(TOWN, SCHOOL, T)); this.car = this.body(van(T.van, T.dark, T.paint));
    const R = 460; this.ground = this.mesh([[-R, 0, -R, R, 0, -R, R, 0, R, -R, 0, R]], [3], [0, 1, 2, 0, 2, 3]);
    this.road = this.soup(band(TOWN, 0, TOWN.length, 6.2)); this.red = this.soup(band(TOWN, SCHOOL[0], SCHOOL[1], 5.6));
    const marks: number[] = []; for (let d = 4; d < TOWN.length - 6; d += 12) marks.push(...band(TOWN, d, d + 5, 0.28)); marks.push(...band(TOWN, 0, TOWN.length, 0.16, -5.5), ...band(TOWN, 0, TOWN.length, 0.16, 5.5));
    this.dashes = this.soup(marks);
  }

  private program(v: string, f: string, names: string[]): Program {
    const gl = this.gl, id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
      gl.attachShader(id, s);
    }
    names.forEach((n, i) => gl.bindAttribLocation(id, i, n));
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Link error");
    const found = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private mesh(data: number[][], sizes: number[], index: number[]): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!, buffers: WebGLBuffer[] = [];
    gl.bindVertexArray(vao);
    data.forEach((d, i) => {
      const b = gl.createBuffer()!; buffers.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, 0, 0);
    });
    const e = gl.createBuffer()!; buffers.push(e);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, buffers, count: index.length };
  }
  private drop(m: Mesh | null) { if (m) { this.gl.deleteVertexArray(m.vao); m.buffers.forEach((b) => this.gl.deleteBuffer(b)); } }
  private body = (s: Solid) => this.mesh([s.pos, s.normal, s.tone], [3, 3, 3], s.index);
  private soup = (pos: number[]) => this.mesh([pos], [3], Array.from({ length: pos.length / 3 }, (_, i) => i));
  private lines(parts: { a: V; b: V; t0?: number; t1?: number }[]): Mesh {
    const pos: number[] = [], other: number[] = [], edge: number[] = [], time: number[] = [], index: number[] = [];
    for (const { a, b, t0 = 0, t1 = 0 } of parts) {
      const at = pos.length / 3;
      pos.push(...a, ...a, ...b, ...b); other.push(...b, ...b, ...a, ...a); edge.push(1, 1, -1, 1, 1, -1, -1, -1); time.push(t0, t0, t1, t1);
      index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
    return this.mesh([pos, other, edge, time], [3, 3, 2, 1], index);
  }

  private tubeMesh(line: Piece[], found: Finding, old: Piece[] | null): Mesh {
    const N = 26, centreA: number[] = [], centreB: number[] = [], across: number[] = [], size: number[] = [], state: number[] = [], index: number[] = [];
    const cuts = [...found.sure, ...found.maybe].flat();
    const within = (spans: [number, number][], t: number) => spans.some(([a, b]) => t >= a && t <= b);
    for (const p of line) {
      const times = new Set([p.a.t, p.b.t]);
      for (let t = Math.ceil(p.a.t * 2) / 2; t < p.b.t; t += 0.5) if (t > p.a.t) times.add(t);
      for (const c of cuts) if (c > p.a.t && c < p.b.t) { times.add(c); }
      const list = [...times].sort((a, b) => a - b);
      const dx = p.b.x - p.a.x, dz = -(p.b.y - p.a.y), l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
      const rad = [Math.max(0.45, p.margin.metres), Math.max(0.45, p.margin.kmh * UP)];
      for (let k = 0; k < list.length - 1; k++) {
        const middle = (list[k] + list[k + 1]) / 2, s = within(found.sure, middle) ? 2 : within(found.maybe, middle) ? 1 : 0, at = state.length;
        for (const t of [list[k], list[k + 1]]) {
          const c = lift(between(p.a, p.b, t)), was = old ? sampleAt(old, t === list[k] ? t + 1e-4 : t - 1e-4) : null;
          const from = was ? lift(was.at) : c, r = was ? [Math.max(0.45, was.margin.metres), Math.max(0.45, was.margin.kmh * UP)] : rad;
          for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, q = Math.cos(a); centreA.push(...from); centreB.push(...c); across.push(sx * q, Math.sin(a), sz * q); size.push(...r, ...rad); state.push(s); }
        }
        for (let i = 0; i < N; i++) index.push(at + i, at + i + 1, at + N + 1 + i, at + i + 1, at + N + 2 + i, at + N + 1 + i);
      }
    }
    return this.mesh([centreA, centreB, across, size, state], [3, 3, 3, 4, 1], index);
  }
  private marks(t: Trip) {
    const pos: number[] = [], corner: number[] = [], kind: number[] = [], index: number[] = [], posts: { a: V; b: V; t0: number; t1: number }[] = [];
    t.raw.forEach((s, i) => {
      const k = t.extra.has(i) ? 2 : t.sent.has(i) ? 1 : 0, p = lift(s), at = kind.length / 2;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...p); corner.push(x, y); kind.push(k, s.t); }
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
      if (k) posts.push({ a: p, b: [p[0], 0, p[2]], t0: s.t, t1: s.t });
    });
    this.drop(this.dots); this.drop(this.posts); this.drop(this.thread);
    this.dots = this.mesh([pos, corner, kind], [3, 2, 2], index); this.posts = this.lines(posts);
    this.thread = this.lines(t.raw.slice(1).map((s, i) => ({ a: lift(t.raw[i]), b: lift(s), t0: t.raw[i].t, t1: s.t })));
  }

  /** The block in the air: every place and speed that would break the rule. */
  rule(zone: Zone, limit: number) {
    this.zone = zone; this.limit = limit;
    const low = limit * UP, high = (limit + TOP) * UP, c = zone.corners, pos: number[] = [], parts: { a: V; b: V }[] = [], rim: { a: V; b: V }[] = [];
    c.forEach(([x, y], i) => {
      const [p, q] = c[(i + 1) % c.length], a: V = [x, low, -y], b: V = [p, low, -q];
      pos.push(...a, ...b, p, high, -q, ...a, p, high, -q, x, high, -y);
      if (i && i < c.length - 1) pos.push(c[0][0], low, -c[0][1], ...a, ...b);
      parts.push({ a, b }, { a, b: [x, low + (high - low) * 0.28, -y] }); rim.push({ a: [x, 0.2, -y], b: [p, 0.2, -q] });
    });
    this.drop(this.block); this.drop(this.edges); this.drop(this.rim);
    this.block = this.soup(pos); this.edges = this.lines(parts); this.rim = this.lines(rim);
    this.wake();
  }
  /** Plays a trip from the start: the drive, the dots that are dropped, and the tube around what is left. */
  play(trip: Trip) {
    if (!this.live && !this.calm && trip.raw[0]) { const s = trip.raw[0]; this.cam = { aim: [s.x + 40, 58, -s.y], dist: LENS * Math.max(100, 110 / this.aspect()) }; }
    this.live = false; this.cursor = null; this.trip = trip; this.open = this.openTo = 0; this.marks(trip);
    this.drop(this.tube); this.tube = this.tubeMesh(trip.line, trip.finding, null); this.morph = 1; this.hot = 0;
    if (this.calm) { this.now = Infinity; this.fall = 1; this.grow = 1; this.stage = "rest"; this.onReady(); this.wake(); return; }
    this.stage = "drive"; this.began = performance.now(); this.now = 0; this.fall = 0; this.grow = 0; this.wake();
  }
  /** Shows how the dots are chosen for a drive that was just made by hand. */
  finish(trip: Trip) { this.play(trip); if (!this.calm) { this.stage = "fall"; this.now = Infinity; this.began = performance.now(); } }
  /** The same trip with other dots, another margin or another limit. The tube changes shape. */
  change(trip: Trip) {
    if (this.stage !== "rest") this.skip();
    const old = this.trip?.line ?? null;
    this.trip = trip; this.marks(trip); this.drop(this.tube);
    this.tube = this.tubeMesh(trip.line, trip.finding, old); this.morph = this.calm ? 1 : 0; this.morphFrom = performance.now(); this.wake();
  }
  /** Steps back to see the whole drive, or moves in on the school again. */
  stepBack(on: boolean) { this.whole = on; this.wake(); }
  skip() { if (this.stage === "rest" || this.stage === "none") return; this.stage = "rest"; this.now = Infinity; this.fall = 1; this.grow = 1; this.onReady(); this.wake(); }
  reveal(on: boolean) { this.openTo = on ? 1 : 0; if (this.calm || !on) this.open = this.openTo; this.wake(); }
  point(t: number | null) { this.cursor = t; this.wake(); }
  /** While someone drives: only the van and the raw dots. */
  driving(raw: Sample[], at: Sample) {
    if (!this.live || raw.length !== this.noted) {
      this.noted = raw.length;
      this.live = true; this.stage = "none"; this.trip = { raw, sent: new Set(), extra: new Set(), line: [{ a: at, b: at, margin: { metres: 0, kmh: 0 } }], finding: { verdict: "no", sure: [], maybe: [] } };
      this.marks(this.trip); this.drop(this.tube); this.tube = null; this.now = Infinity; this.fall = 0; this.grow = 0; this.open = this.openTo = 0;
    }
    this.trip!.line = [{ a: at, b: at, margin: { metres: 0, kmh: 0 } }];
    this.wake();
  }
  turn(dx: number, dy: number) { this.yaw = Math.max(-1.35, Math.min(1.1, this.yaw + dx)); this.pitch = Math.max(0.12, Math.min(1.35, this.pitch + dy)); this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  private tick = (time: number) => {
    this.frame = 0;
    const dt = Math.min(50, time - this.last); this.last = time;
    let busy = this.frameUp(this.aspect(), dt);
    const trip = this.trip, gone = Math.max(0, time - this.began);
    if (trip && this.stage === "drive") {
      const end = trip.raw[trip.raw.length - 1].t; this.now = Math.min(end, (gone / DRIVE) * end); busy = true;
      if (gone >= DRIVE) { this.now = Infinity; this.stage = "fall"; this.began = time; }
    } else if (this.stage === "fall") {
      this.fall = Math.min(1, gone / FALL); busy = true;
      if (this.fall === 1) { this.stage = "grow"; this.began = time; }
    } else if (this.stage === "grow") {
      const t = Math.min(1, gone / GROW); this.grow = 1 - (1 - t) ** 3; busy = true;
      if (t === 1) { this.stage = "rest"; this.onReady(); }
    }
    if (this.morph < 1) { const t = Math.min(1, Math.max(0, (time - this.morphFrom) / MORPH)); this.morph = ease(t); if (t === 1) this.morph = 1; busy = true; }
    if (this.open !== this.openTo) { this.open = Math.min(1, this.open + dt / 2600); busy = true; }
    this.hot += ((this.stage === "rest" && trip?.finding.verdict === "yes" ? 1 : 0) - this.hot) * (this.calm ? 1 : 1 - Math.exp(-dt / 160));
    if (Math.abs(this.hot - Math.round(this.hot)) > 0.01) busy = true;
    this.draw();
    if (busy && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  /** Follows the van while it drives, then moves in on the school zone. */
  private frameUp(aspect: number, dt: number): boolean {
    const fit = (tall: number, wide: number) => LENS * Math.max(tall, wide / aspect), at = this.where(), mid = placeOn(TOWN, (SCHOOL[0] + SCHOOL[1]) / 2);
    const follow = at && (this.live || this.stage === "drive");
    const to: { aim: V; dist: number } = follow ? { aim: [at.x + 12, 58 + Math.max(0, at.v - 48) * 1.5, -at.y], dist: fit(84, 92) }
      : this.whole ? { aim: [-14, 60, 24], dist: fit(118, 330) } : { aim: [mid.x + 2, 60 + Math.max(0, (at?.v ?? 0) - 52) * 1.4, -mid.y], dist: fit(82, 84) };
    if (!this.cam || this.calm) { this.cam = to; return false; }
    const k = 1 - Math.exp(-dt / (follow ? 260 : 420)), c = this.cam;
    c.aim = c.aim.map((n, i) => n + (to.aim[i] - n) * k) as V; c.dist += (to.dist - c.dist) * k;
    return Math.abs(c.dist - to.dist) + Math.hypot(...c.aim.map((n, i) => n - to.aim[i])) > 0.25;
  }
  private camera(aspect: number) {
    const { aim, dist } = this.cam!;
    const cp = Math.cos(this.pitch), eye: V = [aim[0] + dist * cp * Math.sin(this.yaw), aim[1] + dist * Math.sin(this.pitch), aim[2] + dist * cp * Math.cos(this.yaw)];
    const z = [eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]].map((n) => n / dist) as V, l = Math.hypot(z[0], z[2]);
    const x: V = [z[2] / l, 0, -z[0] / l], y: V = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const dot = (a: V) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2], a = (FAR + NEAR) / (NEAR - FAR), b = (2 * FAR * NEAR) / (NEAR - FAR), v = this.view;
    for (let i = 0; i < 3; i++) { v[i * 4] = (x[i] * LENS) / aspect; v[i * 4 + 1] = y[i] * LENS; v[i * 4 + 2] = z[i] * a; v[i * 4 + 3] = -z[i]; }
    v[12] = (-dot(x) * LENS) / aspect; v[13] = -dot(y) * LENS; v[14] = -dot(z) * a + b; v[15] = dot(z);
    this.eye = eye;
  }
  private spot(p: V): Spot {
    const v = this.view, q = [0, 1, 3].map((r) => v[r] * p[0] + v[4 + r] * p[1] + v[8 + r] * p[2] + v[12 + r]);
    return { x: ((q[0] / q[2] + 1) / 2) * this.canvas.clientWidth, y: ((1 - q[1] / q[2]) / 2) * this.canvas.clientHeight };
  }

  private aspect() { return Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight); }

  draw() {
    const { gl, canvas, trip } = this, ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.camera(w / h);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    const begin = (p: Program) => { gl.useProgram(p.id); gl.uniformMatrix4fv(p.at("uView"), false, this.view); gl.uniform3f(p.at("uHaze"), ...T.page); };
    const paint = (m: Mesh | null) => { if (m && m.count) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); } };
    const layer = (m: Mesh | null, tone: V, a = 1, rise = 0, from = 0) => { gl.uniform4f(this.flat.at("uTone"), ...tone, a); gl.uniform1f(this.flat.at("uRise"), rise); gl.uniform1f(this.flat.at("uFrom"), from); paint(m); };
    const wires = (m: Mesh | null, tone: V, a: number, wide: number, until = Infinity) => {
      if (!m) return; begin(this.wire); gl.uniform2f(this.wire.at("uScreen"), w, h); gl.uniform1f(this.wire.at("uWide"), wide * ratio); gl.uniform1f(this.wire.at("uUntil"), Math.min(until, 1e9)); gl.uniform4f(this.wire.at("uTone"), ...tone, a); paint(m);
    };
    begin(this.flat);
    layer(this.ground, T.ground); layer(this.road, T.road); layer(this.red, T.paint); layer(this.dashes, T.dash, 0.75);
    wires(this.rim, T.proof, 0.85, 1.6);

    const at = this.where(), spot = at ? placeAngle(at, trip!.raw) : null;
    const seat = new Float32Array(STILL);
    if (at && spot !== null) { const c = Math.cos(spot), s = Math.sin(spot); seat.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, at.x, 0, -at.y, 1]); }
    const solids = (shade: boolean) => {
      begin(this.solid); gl.uniform3f(this.solid.at("uSun"), ...SUN); gl.uniform1f(this.solid.at("uFlat"), shade ? 1 : 0);
      gl.uniformMatrix4fv(this.solid.at("uPlace"), false, STILL); paint(this.houses);
      if (at) { gl.uniformMatrix4fv(this.solid.at("uPlace"), false, seat); paint(this.car); }
    };
    // Each shadow is painted once, even where two of them meet.
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); solids(true); gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.DEPTH_TEST); solids(false); gl.depthMask(false);

    if (trip) {
      wires(this.posts, T.clear, 0.34 * this.grow, 1.1);
      const cut = this.stage === "rest" ? 1 : this.grow;
      if (at) wires(this.pole(at), T.van, this.live || this.stage !== "rest" ? 0.9 : 0.55, 1.6);
      begin(this.flat); layer(this.block, T.proof, mix(0.3, 0.44, this.hot), TOP * UP, this.limit * UP);
      wires(this.edges, T.proof, 0.95, 2.1);
      if (this.tube && this.grow > 0) {
        begin(this.glass); const g = this.glass;
        gl.uniform1f(g.at("uMix"), this.morph); gl.uniform1f(g.at("uGrow"), cut); gl.uniform3f(g.at("uEye"), ...this.eye); gl.uniform3f(g.at("uSun"), ...SUN);
        gl.uniform3f(g.at("uClear"), ...T.clear); gl.uniform3f(g.at("uDoubt"), ...T.doubt); gl.uniform3f(g.at("uProof"), ...T.proof); paint(this.tube);
      }
      if (this.open > 0) wires(this.thread, T.white, 1, 3, this.open * trip.raw[trip.raw.length - 1].t);
      if (this.dots) {
        begin(this.dot); const d = this.dot;
        gl.uniform2f(d.at("uScreen"), w / ratio, h / ratio); gl.uniform1f(d.at("uNow"), Math.min(1e9, this.now)); gl.uniform1f(d.at("uFall"), this.fall); gl.uniform1f(d.at("uGrow"), this.live ? 0 : Math.max(this.fall, this.grow));
        gl.uniform3f(d.at("uClear"), ...T.clear); gl.uniform3f(d.at("uDoubt"), ...T.doubt); paint(this.dots);
      }
    }
    gl.depthMask(true); gl.bindVertexArray(null);
    if (this.zone) {
      const back = this.zone.corners.map(([x, y]) => this.spot([x, (this.limit + 1) * UP, -y])).sort((p, q) => p.x - q.x)[0], v = at ? this.spot(lift(at)) : { x: -999, y: -999 };
      this.onLabels({ block: back, van: { ...v, kmh: at?.v ?? 0, on: !!at && (this.live || this.stage === "drive" || this.cursor !== null || this.open !== this.openTo) } });
    }
  }
  private mast: Mesh | null = null;
  private pole(at: Sample) { this.drop(this.mast); this.mast = this.lines([{ a: [at.x, 0, -at.y], b: lift(at) }]); return this.mast; }
  /** Where the van is now: along the real drive while it plays, or at the moment someone points at. */
  private where(): Sample | null {
    const t = this.trip;
    if (!t) return null;
    if (this.live) return t.line[0].a;
    const end = t.raw[t.raw.length - 1].t;
    if (this.stage === "drive") return at(t.raw, Math.min(end, this.now));
    if (this.open !== this.openTo && this.openTo) return at(t.raw, this.open * end);
    const rest = t.finding.sure[0] ?? t.finding.maybe[0], time = this.cursor ?? (rest ? (rest[0] + rest[1]) / 2 : end * 0.55);
    return this.openTo ? at(t.raw, time) : sampleAt(t.line, time).at;
  }
}
function at(raw: Sample[], t: number): Sample {
  let i = 0; while (i < raw.length - 2 && raw[i + 1].t <= t) i++;
  return raw.length < 2 ? raw[0] : between(raw[i], raw[i + 1], t);
}
/** The way the road goes at this place, so the van points along it. */
function placeAngle(s: Sample, raw: Sample[]): number {
  let best = 0, near = Infinity;
  for (let d = 0; d <= TOWN.length; d += 4) { const p = placeOn(TOWN, d), l = (p.x - s.x) ** 2 + (p.y - s.y) ** 2; if (l < near) { near = l; best = p.angle; } }
  return raw.length ? best : 0;
}
