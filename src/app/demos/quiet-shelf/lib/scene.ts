import { BAYS, GOODS, TINTS } from "./store";

/**
 * A dark store in WebGL2 without a library. The only lights are the crates that sell, one cold lamp for each doubt,
 * and the torch of the person who goes to look.
 */
type V = [number, number, number];
type Mesh = { vao: WebGLVertexArrayObject; count: number };
type Program = { id: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
const LIGHTS = 14, N = GOODS.length;
const CRATE = { w: 1.32, h: 0.66, d: 1.05 }, PITCH = 1.5, STEP = 1.06, GAP = 1.5;
const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n";
// The light is worked out for each corner and not for each pixel, so that a small laptop chip can draw the store.
const LIT = `
uniform vec4 uSpot[${LIGHTS}]; uniform vec3 uTone[${LIGHTS}]; uniform vec3 uTorch, uAim; uniform float uBeam; uniform vec2 uFar;
vec3 lit(vec3 p, vec3 n) {
  vec3 sum = vec3(.034, .024, .024) + vec3(.02) * max(n.y, 0.);
  for (int i = 0; i < ${LIGHTS}; i++) { vec3 d = uSpot[i].xyz - p; float r = dot(d, d); sum += uTone[i] * (uSpot[i].w * (.3 + .7 * max(dot(n, d) * inversesqrt(r + .01), 0.)) / (.5 + 2.1 * r)); }
  vec3 t = uTorch - p; float far = length(t) + .001, cone = dot(-t / far, normalize(uAim - uTorch));
  return sum + uBeam * vec3(1., .97, .86) * (smoothstep(.86, .965, cone) * (.25 + .75 * max(dot(n, t / far), 0.)) * 5.5 / (1.5 + far * far));
}`;
const CRATE_V = `${HEAD}
uniform mat4 uView; uniform float uMirror;
${LIT}
in vec3 aPos, aNormal; in float aPart; in vec4 aPlace; in vec4 aLive; in vec3 aTint;
out vec3 vBase, vSelf, vLight; out vec2 vAt; out vec2 vLive; out float vHaze; flat out float vFront; flat out vec2 vCell;
void main() {
  vec3 p = aPos + aPlace.xyz; p.z += aLive.z * .82; vLight = lit(p, aNormal);
  if (aPart > .5) { float k = fract(aPart * 7.13 + aPlace.w * .37); vBase = mix(aTint, vec3(1., .96, .9), .25 + .5 * k) * 1.1; vSelf = vBase * aLive.x * .68; vFront = 0.; }
  else { vBase = mix(aTint * .42, vec3(.2, .11, .09), .3) * 1.15; vSelf = aTint * aLive.x * .5; vFront = step(.5, aNormal.z); if (vFront > .5) vSelf = aTint * aLive.x; }
  vAt = vec2(aPos.x / ${(CRATE.w / 2).toFixed(3)}, aPos.y / ${CRATE.h.toFixed(3)}); vLive = aLive.xy; vCell = vec2(mod(aPlace.w, 4.), floor(aPlace.w / 4.));
  p.y *= uMirror; gl_Position = uView * vec4(p, 1.); vHaze = smoothstep(uFar.x, uFar.y, gl_Position.w);
}`;
const CRATE_F = `${HEAD}
uniform sampler2D uNames; uniform float uTime; uniform vec3 uPage;
in vec3 vBase, vSelf, vLight; in vec2 vAt; in vec2 vLive; in float vHaze; flat in float vFront; flat in vec2 vCell; out vec4 color;
void main() {
  vec3 c = vBase * vLight; vec2 q = vAt, l = vec2(q.x / 1.56 + .5, (q.y - .16) / .5);
  float ink = texture(uNames, vec2((vCell.x + clamp(l.x, .01, .99)) / 4., (vCell.y + 1. - clamp(l.y, .02, .98)) / 15.)).r;
  if (vFront > .5) {
    float rim = max(smoothstep(.9, .97, abs(q.x)), max(smoothstep(.9, .98, q.y), 1. - smoothstep(.02, .09, q.y)));
    c += vSelf * (.95 * (1. - .55 * abs(q.x)) * (1. - .35 * abs(q.y - .45)) + .35 * rim);
    float card = step(0., l.x) * step(l.x, 1.) * step(0., l.y) * step(l.y, 1.);
    c = mix(c, mix(vec3(1., .95, .87), vec3(.13, .05, .04), ink) * (vLight * 1.3 + vLive.x * .62 + vec3(.16, .13, .115) + vec3(.11, .23, .275) * vLive.y), card);
    float lamp = step(abs(q.x), .74) * step(.75, q.y) * step(q.y, .87); c = mix(c, vec3(.05, .03, .03), lamp) + lamp * vec3(.56, .91, 1.) * vLive.y * (1.5 + .3 * sin(uTime * 5.));
  } else c += vSelf;
  color = vec4(mix(c, uPage, vHaze), 1.);
}`;
const SOLID_V = `${HEAD}
uniform mat4 uView, uPlace; uniform float uMirror, uSelf;
${LIT}
in vec3 aPos, aNormal, aTone; out vec3 vColor; out float vHaze;
void main() { vec4 p = uPlace * vec4(aPos, 1.); vColor = aTone * (lit(p.xyz, normalize(mat3(uPlace) * aNormal)) + uSelf); p.y *= uMirror; gl_Position = uView * p; vHaze = smoothstep(uFar.x, uFar.y, gl_Position.w); }`;
const SOLID_F = `${HEAD}
uniform float uAlpha; uniform vec3 uPage; in vec3 vColor; in float vHaze; out vec4 color;
void main() { color = vec4(mix(vColor, uPage, vHaze), 1.) * uAlpha; }`;
const HALO_V = `${HEAD}
uniform mat4 uView; uniform vec2 uScreen; in vec2 aPos; in vec4 aPlace; in vec4 aLive; in vec3 aTint; out vec2 vAt; out vec3 vTone;
void main() { vAt = aPos; float cold = aLive.y; vTone = aTint * aLive.x * .20 + vec3(.40, .82, 1.) * cold * .55; vec4 q = uView * vec4(aPlace.xyz + vec3(0., .5, .56 + aLive.z * .82), 1.);
  q.xy += aPos * vec2(1.75, 1.45) * vec2(uScreen.y / uScreen.x, 1.) * 4.4; q.z -= .02 * q.w; gl_Position = q; }`;
const HALO_F = `${HEAD}in vec2 vAt; in vec3 vTone; out vec4 color; void main() { float d = 1. - clamp(length(vAt), 0., 1.); color = vec4(vTone * d * d * d, 0.); }`;
const BEAM_V = `${HEAD}uniform mat4 uView; uniform vec3 uTorch, uAim; in vec3 aPos; out float vK; out float vSide;
void main() { vec3 d = uAim - uTorch, x = normalize(cross(d, vec3(0., 1., 0.))), y = normalize(cross(x, d)); vec3 p = uTorch + d * aPos.z + (x * aPos.x + y * aPos.y) * (.05 + aPos.z * .62); vK = aPos.z; vSide = 1.; gl_Position = uView * vec4(p, 1.); }`;
const BEAM_F = `${HEAD}uniform float uBeam; in float vK; out vec4 color; void main() { color = vec4(vec3(1., .95, .8) * uBeam * .26 * pow(1. - vK * .85, 1.4), 0.); }`;

const rgb = (hex: string): V => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V;
export const PAGE = "#190a08";
const still = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

type Shape = { pos: number[]; normal: number[]; extra: number[]; index: number[] };
const shape = (): Shape => ({ pos: [], normal: [], extra: [], index: [] });
function box(s: Shape, [x, y, z]: V, [w, h, d]: V, extra: number[]) {
  const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2];
  const sides: [V, [number, number, number][]][] = [
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  ];
  for (const [n, c] of sides) {
    const at = s.pos.length / 3;
    for (const [i, j, k] of c) { s.pos.push(X[i], Y[j], Z[k]); s.normal.push(...n); s.extra.push(...extra); }
    s.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
}
function ball(s: Shape, [x, y, z]: V, r: number, tone: number[]) {
  const rows = 8, n = 14, at = s.pos.length / 3;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= n; j++) {
    const a = (i / rows) * Math.PI, b = (j / n) * Math.PI * 2, d: V = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    s.pos.push(x + d[0] * r, y + d[1] * r, z + d[2] * r); s.normal.push(...d); s.extra.push(...tone);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = at + i * (n + 1) + j, b = a + n + 1; s.index.push(a, a + 1, b, b, a + 1, b + 1); }
}

export type Spot = { x: number; y: number; w: number; h: number };
export class Scene {
  private gl: WebGL2RenderingContext; private canvas: HTMLCanvasElement;
  private crate: Program; private solid: Program; private halo: Program; private beam: Program;
  private crates: Mesh; private halos: Mesh; private person: Mesh; private cone: Mesh; private racks: Mesh | null = null; private floor: Mesh;
  private placeBuffer: WebGLBuffer; private liveBuffer: WebGLBuffer;
  private place = new Float32Array(N * 4); private live = new Float32Array(N * 4);
  private flash = new Float32Array(N); private ember = new Float32Array(N); private cold = new Float32Array(N); private coldTo = new Float32Array(N); private out = new Float32Array(N);
  private wide: boolean | null = null; private view = new Float32Array(16); private far = [10, 30];
  private who: { at: V; to: V; item: number; beam: number; on: boolean } = { at: [0, 0, 3], to: [0, 0, 3], item: -1, beam: 0, on: false };
  private frame = 0; private last = 0; private time = 0; private sharp = 1.75; private slow = 0;
  /** Seconds until the light of a sale is gone. */
  calm = false;
  onPlace: (spots: Spot[]) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    const names = ["aPos", "aNormal", "aPart", "aPlace", "aLive", "aTint"];
    this.crate = this.program(CRATE_V, CRATE_F, names); this.solid = this.program(SOLID_V, SOLID_F, ["aPos", "aNormal", "aTone"]);
    this.halo = this.program(HALO_V, HALO_F, ["aPos", "", "", "aPlace", "aLive", "aTint"]); this.beam = this.program(BEAM_V, BEAM_F, ["aPos"]);
    this.placeBuffer = gl.createBuffer()!; this.liveBuffer = gl.createBuffer()!;
    const tints = gl.createBuffer()!, tones = new Float32Array(N * 3);
    GOODS.forEach((g, i) => { const t = rgb(TINTS[g.rack]), k = 0.9 + 0.2 * ((i * 7) % 5) / 4; tones.set(t.map((v) => Math.min(1, v * k)), i * 3); });
    gl.bindBuffer(gl.ARRAY_BUFFER, tints); gl.bufferData(gl.ARRAY_BUFFER, tones, gl.STATIC_DRAW);

    const { w, h, d } = CRATE, c = shape(), t = 0.05;
    box(c, [0, 0, d / 2 - t / 2], [w, h, t], [0]); box(c, [0, 0, -d / 2 + t / 2], [w, h, t], [0]);
    box(c, [-w / 2 + t / 2, 0, 0], [t, h, d - 2 * t], [0]); box(c, [w / 2 - t / 2, 0, 0], [t, h, d - 2 * t], [0]); box(c, [0, 0, 0], [w - 2 * t, t, d - 2 * t], [0]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(c, [(i - 1.5) * 0.3, 0.06, (j - 1) * 0.3], [0.26, h - 0.02 + ((i * 5 + j * 3) % 4) * 0.035, 0.26], [1 + i + j * 4]);
    this.crates = this.mesh([c.pos, c.normal, c.extra], [3, 3, 1], c.index, tints);
    this.halos = this.mesh([[-1, -1, 1, -1, 1, 1, -1, 1]], [2], [0, 1, 2, 0, 2, 3], tints);

    const p = shape(), vest = rgb("#ffb83d"), cloth = rgb("#5b6b8c"), skin = rgb("#b97a56"), dark = rgb("#2a1a18"), band = rgb("#fff6df");
    box(p, [-0.13, 0, 0], [0.19, 0.78, 0.24], cloth); box(p, [0.13, 0, 0], [0.19, 0.78, 0.24], cloth); box(p, [0, 0.78, 0], [0.56, 0.68, 0.34], vest); box(p, [0, 1.0, 0], [0.575, 0.09, 0.355], band);
    box(p, [-0.36, 0.86, 0], [0.15, 0.58, 0.18], vest); box(p, [0.34, 1.22, -0.22], [0.15, 0.15, 0.5], vest); box(p, [0.34, 1.2, -0.56], [0.12, 0.12, 0.26], dark);
    ball(p, [0, 1.68, 0], 0.21, skin); box(p, [0, 1.76, -0.03], [0.42, 0.11, 0.46], vest);
    this.person = this.mesh([p.pos, p.normal, p.extra], [3, 3, 3], p.index);
    const cone: number[] = [], ci: number[] = [], K = 28;
    for (let i = 0; i <= K; i++) { const a = (i / K) * Math.PI * 2; cone.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); if (i < K) ci.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    this.cone = this.mesh([cone], [3], ci);
    const f = shape(), across = [-60, ...Array.from({ length: 65 }, (_, i) => -14 + i * 0.4375), 60], deep = [-60, ...Array.from({ length: 53 }, (_, i) => -16 + i * 0.4375), 40], tile = rgb("#6b4034");
    for (const z of deep) for (const x of across) { f.pos.push(x, 0, z); f.normal.push(0, 1, 0); f.extra.push(...tile); }
    for (let j = 0; j < deep.length - 1; j++) for (let i = 0; i < across.length - 1; i++) { const a = j * across.length + i, b = a + across.length; f.index.push(a, b, a + 1, a + 1, b, b + 1); }
    this.floor = this.mesh([f.pos, f.normal, f.extra], [3, 3, 3], f.index);
    this.names();
  }

  private program(v: string, f: string, names: string[]): Program {
    const gl = this.gl, id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
      gl.attachShader(id, s);
    }
    names.forEach((n, i) => n && gl.bindAttribLocation(id, i, n));
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Link error");
    const found = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private mesh(data: number[][], sizes: number[], index: number[], tints?: WebGLBuffer): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    data.forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, 0, 0); });
    if (tints) for (const [i, b, size] of [[3, this.placeBuffer, 4], [4, this.liveBuffer, 4], [5, tints, 3]] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b); if (i < 5) gl.bufferData(gl.ARRAY_BUFFER, N * 16, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }
  /** The name on every crate, drawn once into one picture. */
  private names() {
    const gl = this.gl, c = document.createElement("canvas"), W = 256, H = 84; c.width = W * 4; c.height = H * 15;
    const ctx = c.getContext("2d")!, tex = gl.createTexture();
    const paint = () => {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      GOODS.forEach((g, i) => { let s = 58; do ctx.font = `600 ${s}px "Changa Variable", sans-serif`; while (ctx.measureText(g.name).width > W - 26 && --s > 20); ctx.fillText(g.name, (i % 4) * W + W / 2, Math.floor(i / 4) * H + H / 2 + 4); });
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic"); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    };
    paint(); document.fonts?.load('600 58px "Changa Variable"').then(() => { paint(); this.wake(); }).catch(() => {});
  }

  /** Two racks side by side on a wide screen, four behind each other on a tall one. */
  private layout(wide: boolean) {
    this.wide = wide;
    const s = shape(), post = rgb("#8a5442"), board = rgb("#6d4032"), W = BAYS * PITCH;
    const spots = [0, 1, 2, 3].map((r): [number, number] => (wide ? [(r % 2 ? 1 : -1) * (W / 2 + GAP / 2), r < 2 ? -5.7 : 0] : [0, -4.35 * (3 - r)]));
    GOODS.forEach((g, i) => { const [x, z] = spots[g.rack]; this.place.set([x + (g.bay - (BAYS - 1) / 2) * PITCH, 0.2 + g.level * STEP, z, i], i * 4); });
    for (const [x, z] of spots) {
      for (let l = 0; l < 3; l++) for (let b = 0; b < BAYS * 2; b++) box(s, [x + (b + 0.5 - BAYS) * (PITCH / 2), 0.12 + l * STEP, z], [PITCH / 2, 0.07, CRATE.d + 0.12], board);
      for (let b = 0; b <= BAYS; b++) for (const d of [-0.56, 0.56]) box(s, [x + (b - BAYS / 2) * PITCH, 0, z + d], [0.08, STEP * 3 - 0.02, 0.07], post);
    }
    this.racks = this.mesh([s.pos, s.normal, s.extra], [3, 3, 3], s.index);
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.placeBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.place);
    if (!this.who.on) this.who.at = this.who.to = wide ? [0, 0, 1.9] : [-W / 2 + 0.4, 0, 2.2];
  }
  private camera(aspect: number) {
    const wide = this.wide!, W = BAYS * PITCH, half = wide ? W + GAP / 2 + 0.9 : W / 2 + 0.45, pitch = wide ? 0.62 : 0.76, lens = 4.8;
    const aim: V = wide ? [0, 1.2, -2.5] : [0, 0.85, -5.6], tall = wide ? 4.35 : 7.9;
    const dist = lens * Math.max(half / aspect * (wide ? 1.03 : 1.12), tall), cp = Math.cos(pitch), sp = Math.sin(pitch), eye: V = [aim[0], aim[1] + dist * sp, aim[2] + dist * cp];
    const z: V = [0, sp, cp], x: V = [1, 0, 0], y: V = [0, cp, -sp], near = 1, far = 120, a = (far + near) / (near - far), b = (2 * far * near) / (near - far), v = this.view;
    const dot = (q: V) => q[0] * eye[0] + q[1] * eye[1] + q[2] * eye[2];
    for (let i = 0; i < 3; i++) { v[i * 4] = (x[i] * lens) / aspect; v[i * 4 + 1] = y[i] * lens; v[i * 4 + 2] = z[i] * a; v[i * 4 + 3] = -z[i]; }
    v[12] = (-dot(x) * lens) / aspect; v[13] = -dot(y) * lens; v[14] = -dot(z) * a + b; v[15] = dot(z);
    this.far = [dist + 7, dist + 19];
  }
  private spot(p: V) { const v = this.view, q = [0, 1, 3].map((r) => v[r] * p[0] + v[4 + r] * p[1] + v[8 + r] * p[2] + v[12 + r]); return [((q[0] / q[2] + 1) / 2) * this.canvas.clientWidth, ((1 - q[1] / q[2]) / 2) * this.canvas.clientHeight]; }

  sold(item: number) { this.flash[item] = 1; this.ember[item] = Math.min(1, this.ember[item] + 0.5); }
  doubt(all: number[] | null) { for (let i = 0; i < N; i++) this.coldTo[i] = all ? Math.max(0, (all[i] - 0.25) / 0.75) : 0; }
  /** Sends the person to a crate, or home with -1. */
  look(item: number) {
    if (item === this.who.item) return;
    this.who.item = item; this.who.on = item >= 0;
    const W = BAYS * PITCH;
    this.who.to = item < 0 ? (this.wide ? [0, 0, 1.9] : [-W / 2 + 0.4, 0, 2.2]) : [this.place[item * 4] + 0.95, 0, this.place[item * 4 + 2] + 2.15];
    this.wake();
  }
  clear() { this.flash.fill(0); this.ember.fill(0); this.cold.fill(0); this.coldTo.fill(0); this.live.fill(0); this.look(-1); this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
  resize() { this.wide = null; this.wake(); }

  private tick = (now: number) => {
    this.frame = 0;
    const before = this.last, dt = Math.min(0.06, (now - before) / 1000), who = this.who; this.last = now; this.time += dt;
    let busy = false;
    const soft = (a: number, b: number, tau: number) => (this.calm ? b : a + (b - a) * (1 - Math.exp(-dt / tau)));
    for (let i = 0; i < N; i++) {
      this.flash[i] *= Math.exp(-dt / (this.calm ? 0.9 : 0.22)); this.ember[i] *= Math.exp(-dt / 1.5); this.cold[i] = soft(this.cold[i], this.coldTo[i], 0.25);
      const open = who.item === i && who.beam > 0.4 ? 1 : 0; this.out[i] = soft(this.out[i], open, 0.14);
      // The rest of the store steps back a little while the torch is on.
      const glow = (who.item === i ? 1 : 1 - 0.5 * who.beam) * (this.calm ? 0.45 : 0.95) * this.flash[i] + (who.item === i ? 0.34 : 0.34 - 0.17 * who.beam) * this.ember[i];
      this.live.set([glow, this.cold[i], this.out[i], 0], i * 4);
      if (glow > 0.01 || this.cold[i] > 0.02 || Math.abs(this.out[i] - open) > 0.01) busy = true;
    }
    const step = this.calm ? 1 : 1 - Math.exp(-dt / 0.2), left = Math.hypot(who.to[0] - who.at[0], who.to[2] - who.at[2]);
    who.at = who.at.map((n, i) => n + (who.to[i] - n) * step) as V;
    who.beam = soft(who.beam, who.on && left < 0.7 ? 1 : 0, 0.1);
    if (left > 0.02 || who.beam > 0.02) busy = true;
    // A slow chip gets fewer pixels instead of a slow store.
    this.slow = busy && now - before > 42 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 24 && this.sharp > 0.8) { this.sharp = Math.max(0.8, Math.min(this.sharp, window.devicePixelRatio || 1) * 0.8); this.slow = 0; }
    this.draw(left);
    if (busy && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private draw(left: number) {
    const { gl, canvas, who } = this, ratio = Math.min(this.sharp, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio)), page = rgb(PAGE);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (this.wide === null) {
      this.layout(w / h > 1.25); this.camera(w / h);
      this.onPlace(GOODS.map((_, i) => {
        const [x, y, z] = [this.place[i * 4], this.place[i * 4 + 1], this.place[i * 4 + 2] + CRATE.d / 2], [l, t] = this.spot([x - CRATE.w / 2, y + CRATE.h, z]), [r, b] = this.spot([x + CRATE.w / 2, y, z]);
        return { x: l, y: t, w: r - l, h: b - t };
      }));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.liveBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.live);
    gl.viewport(0, 0, w, h); gl.clearColor(...page, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const bright = Array.from({ length: N }, (_, i) => i).map((i) => [i, this.live[i * 4] + this.live[i * 4 + 1] * 0.75]).sort((a, b) => b[1] - a[1]).slice(0, LIGHTS);
    const spots = new Float32Array(LIGHTS * 4), tones = new Float32Array(LIGHTS * 3);
    bright.forEach(([i, k], n) => {
      const g = GOODS[i], tint = rgb(TINTS[g.rack]), glow = this.live[i * 4], cold = this.live[i * 4 + 1] * 0.75, sum = Math.max(1e-4, k);
      spots.set([this.place[i * 4], this.place[i * 4 + 1] + 0.4, this.place[i * 4 + 2] + 0.95, k * 1.05], n * 4);
      tones.set([0, 1, 2].map((c) => (tint[c] * glow + [0.5, 0.88, 1][c] * cold) / sum), n * 3);
    });
    const hand: V = [who.at[0] + 0.0, 1.32, who.at[2] - 0.7], aim: V = who.item >= 0 ? [this.place[who.item * 4], this.place[who.item * 4 + 1] + 0.45, this.place[who.item * 4 + 2] + 0.9] : [who.at[0], 0.4, who.at[2] - 3];
    const begin = (p: Program, mirror = 1) => {
      gl.useProgram(p.id); gl.uniformMatrix4fv(p.at("uView"), false, this.view); gl.uniform1f(p.at("uMirror"), mirror);
      gl.uniform4fv(p.at("uSpot"), spots); gl.uniform3fv(p.at("uTone"), tones); gl.uniform3f(p.at("uPage"), ...page); gl.uniform2f(p.at("uFar"), this.far[0], this.far[1]);
      gl.uniform3f(p.at("uTorch"), ...hand); gl.uniform3f(p.at("uAim"), ...aim); gl.uniform1f(p.at("uBeam"), who.beam); gl.uniform1f(p.at("uTime"), this.calm ? 0 : this.time);
    };
    const paint = (m: Mesh, many = 0) => { gl.bindVertexArray(m.vao); if (many) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, many); else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); };
    const turn = Math.atan2(who.to[0] - who.at[0], -(who.to[2] - who.at[2])), face = left > 0.7 ? turn : who.item >= 0 ? -0.36 : 0, seat = still();
    seat.set([Math.cos(face), 0, Math.sin(face), 0, 0, 1, 0, 0, -Math.sin(face), 0, Math.cos(face), 0, who.at[0], left > 0.3 && !this.calm ? Math.abs(Math.sin(this.time * 13)) * 0.07 : 0, who.at[2], 1]);
    const all = (mirror: number) => {
      begin(this.crate, mirror); paint(this.crates, N);
      begin(this.solid, mirror); gl.uniform1f(this.solid.at("uAlpha"), 1); gl.uniform1f(this.solid.at("uSelf"), 0); gl.uniformMatrix4fv(this.solid.at("uPlace"), false, still()); paint(this.racks!);
      gl.uniform1f(this.solid.at("uSelf"), 0.2 + 0.35 * who.beam); gl.uniformMatrix4fv(this.solid.at("uPlace"), false, seat); paint(this.person);
    };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    all(-1);
    // The polished floor lets a little of the mirrored store shine through.
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    begin(this.solid); gl.uniform1f(this.solid.at("uAlpha"), 0.8); gl.uniform1f(this.solid.at("uSelf"), 0.05); gl.uniformMatrix4fv(this.solid.at("uPlace"), false, still()); paint(this.floor);
    gl.disable(gl.BLEND); all(1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    begin(this.halo); gl.uniform2f(this.halo.at("uScreen"), w, h); gl.disable(gl.DEPTH_TEST); paint(this.halos, N);
    if (who.beam > 0.01) { gl.enable(gl.DEPTH_TEST); begin(this.beam); paint(this.cone); }
    gl.depthMask(true); gl.bindVertexArray(null);
  }
}
