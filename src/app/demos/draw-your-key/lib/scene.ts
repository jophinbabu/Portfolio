import { band, blade, block, clamp, core, CUTS, cutAt, DEEP, ease, edge, handle, LENGTH, LOCK, mix, pin, shafts, smooth, spring, STRIDE, TOP, wheel, wire } from "./shape.ts";
import type { Line, Mesh } from "./shape.ts";

/** The steel plate, the wire you draw, the key and the clear lock. WebGL2 without a library. Draws only while something moves. */
export type Stroke = { x: number; y: number; start?: boolean };
type Free = { x: number; y: number; w: number; h: number };
const HEAD = "#version 300 es\nprecision highp float;\n", TALL = 10, FAR = 21, HALF = TALL / 2 / FAR;
/** Steel changes color with heat: straw, bronze, purple, blue. */
export const TEMPER = ["#aeb6bc", "#e9cd85", "#d79a35", "#a4502a", "#6d2a72", "#3b3a9c", "#1767b3"];
const linear = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const V_MAIN = `${HEAD}uniform mat4 uView, uBody; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aMore; out vec3 vAt, vNormal, vOwn; out vec2 vMore;
void main() { vec4 p = uBody * vec4(aPos, 1.); vAt = p.xyz; vOwn = aPos; vNormal = mat3(uBody) * aNormal; vMore = aMore; gl_Position = uView * p; }`;
const ROOM = `const float FAR = ${FAR.toFixed(1)};
float box(vec2 p, vec2 a, vec2 b, float r) { vec2 q = smoothstep(a - r, a + r, p) * (1. - smoothstep(b - r, b + r, p)); return q.x * q.y; }
// A workshop: a bright ceiling, a window on the left, a lamp on the right and a dark bench.
vec3 room(vec3 d, float r) {
  vec3 c = mix(vec3(.13, .15, .18), vec3(.62, .67, .72), smoothstep(-.55 - r, .75 + r, d.y)); vec2 p = d.xy / max(d.z + .35, .12);
  float front = smoothstep(-.3, .1, d.z); c = mix(c, vec3(.05, .06, .08), front * box(p, vec2(-3., -.42), vec2(3., -.2), .05 + r) * .75);
  c += vec3(2.2, 2.25, 2.3) * front * box(p, vec2(-1.1, .16), vec2(-.22, .95), .03 + r); c += vec3(1.7, 1.6, 1.45) * front * box(p, vec2(.42, -.05), vec2(.6, 1.2), .025 + r); return c + vec3(.35) * smoothstep(.75, 1., d.y);
}
vec3 show(vec3 c) { c = c / (1. + c * .16); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`;
const F_MAIN = `${HEAD}uniform vec3 uTemper[7]; uniform float uHeat, uDim; in vec3 vAt, vNormal, vOwn; in vec2 vMore; out vec4 color; ${ROOM}
float hash(float x) { return fract(sin(x * 91.17) * 43758.5); }
void main() {
  vec3 v = normalize(vec3(0., 0., FAR) - vAt), n = normalize(vNormal); if (dot(n, v) < 0.) n = -n;
  if (vMore.y > .5) { float s = vOwn.y * 46. + vOwn.z * 31., a = hash(floor(s)), b = hash(floor(s) + 1.); n = normalize(n + vec3(0., (mix(a, b, smoothstep(0., 1., fract(s))) - .5) * .07, 0.)); }
  float face = clamp(dot(n, v), 0., 1.), heat = clamp((uHeat < 0. ? vMore.x : uHeat) + (1. - face) * .1 * step(.02, uHeat < 0. ? vMore.x : uHeat), 0., 1.) * 5.999; int i = int(heat); vec3 metal = mix(uTemper[i], uTemper[min(i + 1, 6)], fract(heat));
  vec3 r = reflect(-v, n), c = room(r, vMore.y > .5 ? .16 : .05) * mix(metal, vec3(1.), pow(1. - face, 5.) * .7) * 1.42 + metal * (.05 + .16 * max(dot(n, normalize(vec3(-.4, .6, .7))), 0.));
  color = vec4(show(c * uDim), 1.);
}`;
const F_GLASS = `${HEAD}uniform vec4 uTint; uniform float uSeen; in vec3 vAt, vNormal, vOwn; in vec2 vMore; out vec4 color; ${ROOM}
void main() {
  vec3 v = normalize(vec3(0., 0., FAR) - vAt), n = normalize(vNormal); if (dot(n, v) < 0.) n = -n; float face = clamp(dot(n, v), 0., 1.), f = .02 + .6 * pow(1. - face, 4.5), rim = vMore.x;
  vec3 light = room(reflect(-v, n), .05) * f + vec3(.85, .95, 1.) * rim * .22; float a = clamp(uTint.a + f * .22 + rim * .14, 0., 1.); vec3 c = uTint.rgb * uTint.a + show(light) * .42; color = vec4(c, a) * uSeen;
}`;
const F_FLAT = `${HEAD}uniform vec4 uTint; in vec3 vAt, vNormal, vOwn; in vec2 vMore; out vec4 color; void main() { color = vec4(uTint.rgb * uTint.a, uTint.a); }`;
const V_PLATE = `${HEAD}out vec2 vP; void main() { vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(vP, 0., 1.); }`;
const F_PLATE = `${HEAD}uniform sampler2D uShade; uniform vec2 uHalf, uSpan, uRes; uniform float uBack, uSoft; in vec2 vP; out vec4 color; ${ROOM}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float line(float y, float x) { float a = floor(y); return mix(hash(vec2(a, floor(x))), hash(vec2(a, floor(x) + 1.)), smoothstep(0., 1., fract(x))); }
void main() {
  vec2 w = vP * uHalf, q = w / uSpan * .5 + .5; float shade = 0., l = uSoft; vec2 d = exp2(l) / vec2(textureSize(uShade, 0)) * .55;
  for (int i = 0; i < 4; i++) shade += textureLod(uShade, q + d * vec2(i < 2 ? -1. : 1., (i & 1) == 0 ? -.6 : .6) , l).r; shade += textureLod(uShade, q, max(l - 1.3, 0.)).r * 2.; shade /= 6.;
  float px = vP.y * uRes.y * .5, grain = (line(px * .9, vP.x * 5. + 7.) + line(px * .37 + 9., vP.x * 3. + 3.) - 1.) * .022;
  // Brushed steel spreads the light of the window into a wide soft band.
  float band = exp(-pow((vP.x * uRes.x / uRes.y + .62 + vP.y * .22) * .8, 2.)); vec3 c = mix(vec3(.655, .695, .72), vec3(.785, .812, .828), band) + grain - .05 * dot(vP * .5, vP * .5);
  color = vec4(c * mix(vec3(1.), vec3(.56, .6, .665), clamp(shade * 1.12, 0., 1.)), 1.);
}`;
const V_CAST = `${HEAD}uniform mat4 uBody; uniform vec2 uSpan; uniform float uBack; layout(location=0) in vec3 aPos; void main() { vec3 p = (uBody * vec4(aPos, 1.)).xyz; p.xy += vec2(.42, -.62) * (p.z - uBack); gl_Position = vec4(p.xy / uSpan, 0., 1.); }`, F_CAST = `${HEAD}uniform float uSeen; out vec4 color; void main() { color = vec4(uSeen); }`;
const V_CHIP = `${HEAD}uniform mat4 uView, uBody; uniform float uDot; layout(location=0) in vec4 aChip; out float vHeat; void main() { vHeat = fract(aChip.w); gl_Position = uView * uBody * vec4(aChip.xyz, 1.); gl_PointSize = floor(aChip.w) * uDot; }`, F_CHIP = `${HEAD}uniform vec3 uTemper[7]; in float vHeat; out vec4 color; void main() { vec2 p = gl_PointCoord - .5; if (abs(p.x + p.y) > .3 || abs(p.x - p.y) > .62) discard; int i = int(vHeat * 3.); color = vec4(pow(uTemper[i] * 1.25, vec3(1. / 2.2)), 1.); }`;

type Program = { id: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
type Buffer = { vao: WebGLVertexArrayObject; points: WebGLBuffer; index: WebGLBuffer; count: number };
type M4 = Float32Array;
const times = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const move = (x: number, y: number, z: number, s = 1, sy = s): M4 => new Float32Array([s, 0, 0, 0, 0, sy, 0, 0, 0, 0, s, 0, x, y, z, 1]);
const spinX = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, spinY = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
/** Key pins 1 to 11 are feelers of one length. */
const FEELER = 0.36, REST = -0.12, LAST = CUTS - 1;
const BLANK = new Array<number>(CUTS).fill(0);

export class Scene {
  private gl: WebGL2RenderingContext; private metal: Program; private glass: Program; private flat: Program; private plate: Program; private cast: Program; private chip: Program; private none: WebGLVertexArrayObject;
  private wire: Buffer; private blade: Buffer; private wheel: Buffer; private feeler: Buffer; private last: Buffer; private driver: Buffer; private spring: Buffer; private block: Buffer; private core: Buffer; private shafts: Buffer; private band: Buffer; private chips: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer };
  private shade: { frame: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }; private view: M4 = new Float32Array(16);
  private frame = 0; private then = 0; private turn = 0; private free: Free = { x: 0, y: 0, w: 1, h: 1 }; private w = 1; private h = 1; private lost = false; private jobs = new Set<(now: number) => boolean>(); private round = 0;
  /** The line on the plate, and the same line as the handle. */ private flatLine: Line = { x: [], y: [], z: [], heat: [], r: [] }; private bent: { x: number[]; y: number[]; z: number[] } = { x: [], y: [], z: [] }; private thin: boolean[] = []; private wireOld = true;
  private s = { /** 0 on the plate, 1 in the hand. */ lift: 0, spin: 0, grown: 0, depths: [...BLANK], heat: 0, wheelX: -9, wheelUp: 9, wheelTurn: 0, lock: 0, away: LENGTH + 0.9, turned: 0, off: 0, glow: 0, yaw: 0, pitch: 0 }; private bladeOld = true; private flying: { p: [number, number, number]; v: [number, number, number]; size: number; born: number }[] = [];
  calm = false; onLost: () => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("No WebGL2"); this.gl = gl;
    this.metal = this.program(V_MAIN, F_MAIN); this.glass = this.program(V_MAIN, F_GLASS); this.flat = this.program(V_MAIN, F_FLAT); this.plate = this.program(V_PLATE, F_PLATE); this.cast = this.program(V_CAST, F_CAST); this.chip = this.program(V_CHIP, F_CHIP); this.none = gl.createVertexArray()!;
    this.wire = this.buffer(); this.blade = this.buffer(); [this.wheel, this.feeler, this.last, this.driver, this.spring, this.block, this.core, this.shafts, this.band] = [wheel(), pin(0.13, FEELER), pin(0.13, 1), pin(0.13, 0.5, false), spring(0.1), block(), core(), shafts(), band()].map((m) => this.buffer(m));
    const vao = gl.createVertexArray()!, buffer = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null); this.chips = { vao, buffer };
    const w = 1024, h = 512, tex = gl.createTexture()!, frame = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.R8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.shade = { frame, tex, w, h };
    canvas.addEventListener("webglcontextlost", this.gone);
  }
  private gone = (e: Event) => { e.preventDefault(); this.lost = true; this.onLost(); };
  private program(v: string, f: string): Program {
    const gl = this.gl, id = gl.createProgram()!; for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error"); gl.attachShader(id, s); gl.deleteShader(s); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? "Link error"); const found = new Map<string, WebGLUniformLocation | null>(); return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private buffer(m?: Mesh): Buffer { const gl = this.gl, vao = gl.createVertexArray()!, points = gl.createBuffer()!, index = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, points); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([at, n, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, STRIDE * 4, from); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); const b = { vao, points, index, count: 0 }; if (m) this.fill(b, m); return b; }
  private fill(b: Buffer, m: Mesh) { const gl = this.gl; gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.points); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.DYNAMIC_DRAW); gl.bindVertexArray(null); b.count = m.index.length; }

  /** `free` is the part of the canvas that no text covers, in CSS pixels. */
  size(w: number, h: number, dpr: number, free: Free) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.free = free; const d = Math.min(dpr, 2), cw = Math.round(this.w * d), ch = Math.round(this.h * d); if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; } const n = 4, f = 60, a = this.w / this.h; this.view = new Float32Array([1 / (HALF * a), 0, 0, 0, 0, 1 / HALF, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, (FAR * (f + n) - 2 * f * n) / (f - n), FAR]); this.wake(); }
  private wake() { if (!this.frame && !this.lost) this.frame = requestAnimationFrame(this.tick); }
  private tick = (now: number) => { this.frame = 0; if (this.lost) return; const dt = this.then ? Math.min(0.05, (now - this.then) / 1000) : 0.016; this.then = now; this.turn += dt; for (const j of [...this.jobs]) if (j(now)) this.jobs.delete(j); this.fly(dt); this.draw(); if (this.jobs.size || this.flying.length) this.wake(); else this.then = 0; };
  /** Plays `step` from 0 to 1. Everything that was still playing before `stop` is dropped. */
  private play(ms: number, step: (k: number) => void): Promise<boolean> { const round = this.round; if (this.calm) { step(1); this.wake(); return Promise.resolve(true); } let from = 0; return new Promise((done) => { this.jobs.add((now) => { if (round !== this.round) { done(false); return true; } from ||= now; const k = clamp((now - from) / ms); step(k); if (k < 1) return false; done(true); return true; }); this.wake(); }); }
  private stop() { this.round++; }
  free3d() { this.stop(); cancelAnimationFrame(this.frame); this.frame = 0; this.canvas.removeEventListener("webglcontextlost", this.gone); }

  /** Lays the line on the plate. Places are CSS pixels in the canvas. */
  setLine(points: Stroke[], heat: number[]) {
    const k = TALL / this.h, l = smooth(points.map((p) => ({ x: (p.x - this.w / 2) * k, y: (this.h / 2 - p.y) * k, start: p.start })), heat, points.length > 500 ? 2 : 3); this.thin = l.thin; const n = l.x.length;
    this.flatLine = { x: l.x, y: l.y, z: l.x.map((_, i) => 0.09 + i * 0.00045), heat: l.heat, r: new Array<number>(n).fill(0.085) }; this.bent = n > 1 ? handle(l.x, l.y) : { x: [], y: [], z: [] }; this.wireOld = true; this.wake();
  }
  /** Back to an empty plate. */
  reset() { this.stop(); Object.assign(this.s, { lift: 0, spin: 0, grown: 0, depths: [...BLANK], heat: 0, wheelX: -9, wheelUp: 9, lock: 0, away: LENGTH + 0.9, turned: 0, off: 0, glow: 0, yaw: 0, pitch: 0 }); this.flying = []; this.bladeOld = this.wireOld = true; this.wake(); }
  private put(depths: number[]) { this.s.depths = depths; this.bladeOld = true; }

  /** The wire leaves the plate, becomes a handle, and the wheel cuts the blade. `told` hears about every finished cut. */
  async cut(depths: number[], heat: number, told: (n: number) => void): Promise<boolean> {
    this.stop(); const s = this.s; Object.assign(s, { lock: 0, away: LENGTH + 0.9, turned: 0, off: 0, glow: 0, heat, yaw: 0, pitch: 0 }); this.put([...BLANK]);
    if (!(await this.play(1700, (k) => { const e = ease(k); s.lift = e; s.spin = this.calm ? 0 : ease(clamp((k - 0.2) / 0.8)) * Math.PI * 2; s.grown = ease(clamp((k - 0.45) / 0.5)); s.yaw = -0.42 * e; s.pitch = 0.2 * e; this.wireOld = this.bladeOld = true; }))) return false; s.spin = 0;
    if (this.calm) { this.put([...depths]); told(CUTS); this.wake(); return true; }
    let done = 0; if (!(await this.play(3600, (k) => {
      const t = clamp((k - 0.06) / 0.88) * CUTS, i = Math.min(CUTS - 1, Math.floor(t)), f = t - i, down = f < 0.3 ? ease(f / 0.3) : f < 0.6 ? 1 : 1 - ease((f - 0.6) / 0.4); this.put(depths.map((d, j) => (j < i ? d : j === i ? d * (f < 0.3 ? down : 1) : 0))); const y = TOP - depths[i] * DEEP * down + (1 - down) * 0.2;
      s.wheelX = i === CUTS - 1 || f < 0.6 ? cutAt(i) : mix(cutAt(i), cutAt(i + 1), ease((f - 0.6) / 0.4)); s.wheelUp = y + 1.05 + 5 * (1 - ease(clamp(k / 0.06))) + 5 * ease(clamp((k - 0.95) / 0.05)); if (f > 0.12 && f < 0.5 && k < 0.95) this.chipsAt(cutAt(i), y); while (done < i || (done === i && f > 0.3 && done < CUTS)) told(++done);
    }))) return false; s.wheelUp = 9; s.wheelX = -9; this.put([...depths]); if (done < CUTS) told(CUTS); return true;
  }
  /** The clear lock arrives and the key goes in. */
  async enter(off: number): Promise<boolean> { this.stop(); const s = this.s; s.off = off; s.turned = 0; s.lift = s.grown = 1; s.spin = 0; s.wheelX = -9; const from = s.lock, away = s.away, yaw = s.yaw, pitch = s.pitch; if (!(await this.play(700, (k) => { s.lock = mix(from, 1, ease(k)); s.yaw = mix(yaw, -0.46, ease(k)); s.pitch = mix(pitch, 0.22, ease(k)); }))) return false; return this.play(1100, (k) => { s.away = mix(away, 0, ease(k)); }); }
  /** Pulls the key out a little, changes its cuts and pushes it back. */
  async change(depths: number[], off: number, quick = false): Promise<boolean> {
    this.stop(); const s = this.s, old = [...s.depths], turned = s.turned; s.lift = s.grown = s.lock = 1; s.spin = 0; s.wheelX = -9; if (turned) await this.play(quick ? 60 : 260, (k) => { s.turned = turned * (1 - ease(k)); }); const from = s.away; s.glow = 0;
    if (!(await this.play(quick ? 110 : 420, (k) => { s.away = mix(from, quick ? 0.5 : 2.4, ease(k)); }))) return false; s.off = off; if (!(await this.play(quick ? 60 : 260, (k) => this.put(old.map((d, i) => mix(d, depths[i], ease(k))))))) return false; return this.play(quick ? 110 : 480, (k) => { s.away = mix(quick ? 0.5 : 2.4, 0, ease(k)); });
  }
  /** Turns the key, or lets it bump against the last pin. */
  async twist(opens: boolean, quick = false): Promise<boolean> { const s = this.s; if (this.calm) { s.turned = opens ? 1 : 0; s.glow = opens ? 1 : -1; this.wake(); return true; } return this.play(opens ? 900 : quick ? 160 : 520, (k) => { s.glow = (opens ? 1 : -1) * clamp(k * 5); s.turned = opens ? 1 - Math.pow(1 - k, 3) * (1 + 1.4 * k) : Math.sin(k * Math.PI * (quick ? 1 : 3)) * 0.05 * (1 - k * 0.6); }); }
  /** Shows other cuts at once, while the finder tries them. */
  try(depths: number[], off: number) { this.put(depths); this.s.off = off; this.s.away = 0; this.s.turned = 0; this.s.glow = -1; this.wake(); }
  tilt(dx: number, dy: number) { if (this.s.lift < 1) return; this.s.yaw = clamp(this.s.yaw + dx * 0.007, -1.35, 1.35); this.s.pitch = clamp(this.s.pitch + dy * 0.005, -0.5, 0.95); this.wake(); }

  private chipsAt(x: number, y: number) { for (let i = 0; i < 2; i++) this.flying.push({ p: [x + (Math.random() - 0.5) * 0.14, y, 0.12], v: [(Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 2.6, 1.2 + Math.random() * 2.4], size: 2 + Math.floor(Math.random() * 4), born: Math.random() }); }
  private fly(dt: number) { this.flying = this.flying.filter((c) => { c.v[1] -= 13 * dt; c.p[0] += c.v[0] * dt; c.p[1] += c.v[1] * dt; c.p[2] += c.v[2] * dt; return c.p[1] > -6; }); }

  private body(): M4 {
    const s = this.s, k = TALL / this.h, e = s.lift, cx = (this.free.x + this.free.w / 2 - this.w / 2) * k, cy = (this.h / 2 - this.free.y - this.free.h / 2) * k, inLock = s.lock, wide = mix(10.6, 11.5, inLock), tall = mix(4.4, 6.2, inLock), size = Math.min((this.free.w * k) / wide, (this.free.h * k) / tall, 1.3), middle = mix(1.45, 1.75, inLock), up = mix(-0.05, 0.45, inLock);
    // At e = 0 this is no movement at all, so the wire starts exactly where it was drawn.
    return e <= 0 ? move(0, 0, 0) : times(times(times(move(cx * e, cy * e, 0.6 * e), spinX(s.pitch)), spinY(s.yaw + s.spin)), times(move(0, 0, 0, mix(1, size, e)), move(-middle * e, -up * e, 0)));
  }
  private draw() {
    const gl = this.gl, s = this.s, e = s.lift, body = this.body(), slid = times(body, move(-s.away * s.lock, 0, 0)), keyed = times(slid, spinX(-s.turned * 1.32));
    if (this.wireOld) { const f = this.flatLine, b = this.bent, n = f.x.length, at = (i: number): [number, number, number] => [mix(f.x[i], b.x[i], e), mix(f.y[i], b.y[i], e), mix(f.z[i], b.z[i], e)], l: Line = { x: [], y: [], z: [], heat: f.heat, r: [] }; for (let i = 0; i < n; i++) { const p = at(i); l.x.push(p[0]); l.y.push(p[1]); l.z.push(p[2]); l.r.push(mix(this.thin[i] ? 0 : 0.085, 0.105, e)); } this.fill(this.wire, wire(l)); this.wireOld = false; }
    if (this.bladeOld) { if (s.grown > 0) this.fill(this.blade, blade(s.depths, s.heat, s.grown)); this.bladeOld = false; }
    const back = mix(0, -2.7, e), a = this.w / this.h, reach = (FAR - back) / FAR, half: [number, number] = [(TALL / 2) * a * reach, (TALL / 2) * reach], span: [number, number] = [half[0] * 1.15, half[1] * 1.15];
    const parts: { m: Buffer; at: M4; heat: number; from?: number }[] = []; if (this.wire.count) parts.push({ m: this.wire, at: keyed, heat: -1 }); if (s.grown > 0 && this.blade.count) parts.push({ m: this.blade, at: keyed, heat: -1 }); if (s.wheelX > -5) parts.push({ m: this.wheel, at: times(times(body, move(s.wheelX, s.wheelUp, 0)), spinX(this.turn * 26)), heat: 0 });
    const lockAt = times(body, move((1 - s.lock) * 9, 0, 0)), turned = times(lockAt, spinX(-s.turned * 1.32));
    if (s.lock > 0.02) {
      const foot = (i: number) => { const x = cutAt(i) + s.away; return x > LENGTH - 0.1 ? REST : Math.max(REST, edge(x, s.depths)); };
      for (let i = 0; i < CUTS; i++) { const y = foot(i); if (i < LAST) { parts.push({ m: this.feeler, at: times(turned, move(cutAt(i), y, 0)), heat: 0.02 }); continue; } const rest = LOCK.core + s.off + (y - (TOP - s.depths[LAST] * DEEP)), long = Math.max(0.2, rest - y); parts.push({ m: this.last, at: times(turned, move(cutAt(i), y, 0, 1, long)), heat: 0.93 }); const joint = s.turned > 0.12 ? LOCK.core : Math.max(rest, y + long); parts.push({ m: this.driver, at: times(lockAt, move(cutAt(i), joint + 0.015, 0)), heat: 0.36 }); parts.push({ m: this.spring, at: times(lockAt, move(cutAt(i), joint + 0.52, 0, 1, Math.max(0.1, LOCK.high - 0.12 - joint - 0.52))), heat: 0 }); }
    }
    // Shadow: everything is pressed flat onto the plate, and blurred by its distance.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.frame); gl.viewport(0, 0, this.shade.w, this.shade.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.useProgram(this.cast.id); gl.uniform2f(this.cast.at("uSpan"), ...span); gl.uniform1f(this.cast.at("uBack"), back); gl.uniform1f(this.cast.at("uSeen"), 1);
    for (const p of parts) { gl.uniformMatrix4fv(this.cast.at("uBody"), false, p.at); this.go(p.m); } if (s.lock > 0.02) { gl.uniform1f(this.cast.at("uSeen"), 0.3); gl.uniformMatrix4fv(this.cast.at("uBody"), false, lockAt); this.go(this.block); } gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shade.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.plate.id); gl.uniform1i(this.plate.at("uShade"), 0); gl.uniform2f(this.plate.at("uHalf"), ...half); gl.uniform2f(this.plate.at("uSpan"), ...span); gl.uniform2f(this.plate.at("uRes"), this.w, this.h); gl.uniform1f(this.plate.at("uSoft"), mix(0.6, 3.6, e)); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.useProgram(this.metal.id); gl.uniformMatrix4fv(this.metal.at("uView"), false, this.view); gl.uniform3fv(this.metal.at("uTemper"), TEMPER.flatMap(linear)); gl.uniform1f(this.metal.at("uDim"), 1); for (const p of parts) { gl.uniform1f(this.metal.at("uHeat"), p.heat); gl.uniformMatrix4fv(this.metal.at("uBody"), false, p.at); this.go(p.m); }
    if (this.flying.length) { const d = new Float32Array(this.flying.flatMap((c) => [...c.p, c.size + c.born * 0.99])); gl.useProgram(this.chip.id); gl.uniformMatrix4fv(this.chip.at("uView"), false, this.view); gl.uniformMatrix4fv(this.chip.at("uBody"), false, body); gl.uniform1f(this.chip.at("uDot"), (this.canvas.height / this.h) * 1.5); gl.uniform3fv(this.chip.at("uTemper"), TEMPER.flatMap(linear)); gl.bindVertexArray(this.chips.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.chips.buffer); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, this.flying.length); }
    if (s.lock > 0.02) {
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE); const seen = clamp(s.lock * 1.6 - 0.4);
      if (s.glow) { const c = linear(s.glow > 0 ? TEMPER[6] : TEMPER[3]).map((x) => x ** (1 / 2.2)); gl.useProgram(this.flat.id); gl.uniformMatrix4fv(this.flat.at("uView"), false, this.view); gl.uniform4f(this.flat.at("uTint"), c[0], c[1], c[2], Math.abs(s.glow) * 0.5); gl.uniformMatrix4fv(this.flat.at("uBody"), false, lockAt); gl.disable(gl.CULL_FACE); this.go(this.band); gl.enable(gl.CULL_FACE); }
      gl.useProgram(this.glass.id); gl.uniformMatrix4fv(this.glass.at("uView"), false, this.view); gl.uniform1f(this.glass.at("uSeen"), seen); const pane = (m: Buffer, at: M4, side: number, tint: [number, number, number, number]) => { gl.cullFace(side); gl.uniform4f(this.glass.at("uTint"), ...tint); gl.uniformMatrix4fv(this.glass.at("uBody"), false, at); this.go(m); };
      pane(this.block, lockAt, gl.FRONT, [0.62, 0.76, 0.86, 0.07]); pane(this.core, turned, gl.FRONT, [0.4, 0.56, 0.7, 0.07]); pane(this.shafts, turned, gl.BACK, [0.7, 0.8, 0.88, 0.02]); pane(this.core, turned, gl.BACK, [0.6, 0.74, 0.84, 0.03]); pane(this.block, lockAt, gl.BACK, [0.7, 0.82, 0.9, 0.03]);
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }
  private go(m: Buffer) { this.gl.bindVertexArray(m.vao); this.gl.drawElements(this.gl.TRIANGLES, m.count, this.gl.UNSIGNED_INT, 0); }
}
