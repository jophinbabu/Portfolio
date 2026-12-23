import { LOOKS, lookOf, near, outlines, peg, tallOf, type Body } from "./figures";
import { dice, type Town } from "./town";

/**
 * Ten thousand people on red sand, seen from high above, with the sun behind the viewer. WebGL2 without a library.
 * The shadows are drawn first into a picture of their own, so that two shadows on top of each other do not get darker.
 */
type Program = { id: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number; indexed: boolean };
const MOST = 900, HEAD = "#version 300 es\nprecision highp float;\n", ANGLE = 0.66, GAP = 1.34, LENS = 5.2, PITCH = 0.98, NEAR = 21, LONG = 1;
const STATE = "uniform float uTime; float state(vec4 s) { float k = clamp((uTime - s.z) / .45, 0., 1.); return mix(s.x, s.y, k * k * (3. - 2. * k)); }";
const PEOPLE_V = `${HEAD}${STATE}
uniform mat4 uView; uniform vec3 uSun, uSand; uniform float uClose, uCut, uNear, uGrow, uRare; uniform vec4 uFree; uniform vec3 uDark; uniform sampler2D uMask;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in float aTone;
layout(location=3) in vec4 aPlace; layout(location=4) in vec3 aCloth; layout(location=5) in vec3 aSecond; layout(location=6) in vec4 aState; layout(location=7) in vec4 aSkin;
out vec3 vColor;
void main() {
  float s = state(aState); if ((aState.w > uCut) != (uClose > .5)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 foot = uView * vec4(aPlace.x, 0., aPlace.y, 1.); float free = 1. - uFree.z * (1. - smoothstep(uFree.x, uFree.y, (uFree.w > .5 ? -foot.y : foot.x) / foot.w)); if (free < .02 || abs(foot.x) > foot.w * 1.25 || abs(foot.y) > foot.w * 1.6) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float a = aSkin.w, c = cos(a), n = sin(a); vec3 p = aPos, q = p; float low = 1. - smoothstep(.06, .5, p.y);
  // Sitting: the legs fold under the body and spread, the upper part stays as it is.
  q.y = p.y < .46 ? p.y * .16 : p.y - .386; q.xz *= 1.05 + 1.15 * low; q.z += low * .05; p = mix(q, p, s) * aPlace.z * uGrow * (1. + uRare * s) * free; p.xz = mat2(c, n, -n, c) * p.xz; vec3 m = aNormal; m.xz = mat2(c, n, -n, c) * m.xz;
  int t = int(aTone + .5); vec3 col = t == 0 ? aCloth : t == 1 ? aSecond : t == 2 ? aSkin.xyz : vec3(.17, .09, .1); float d = max(dot(normalize(m), uSun), 0.);
  col *= mix(vec3(.62, .5, .56), vec3(1.06, 1.02, .97), smoothstep(-.05, .75, d)); col = mix(col, uSand * (.84 + .26 * d), (1. - s) * mix(.9, .62, uNear));
  // A long shadow falls over the people who sit in its way.
  float under = smoothstep(.62, .95, textureLod(uMask, foot.xy / foot.w * .5 + .5, 0.).r) * (1. - s); col = mix(col, uDark * (.9 + .5 * d), under * .92);
  vColor = col; gl_Position = uView * vec4(p.x + aPlace.x, p.y, p.z + aPlace.y, 1.);
}`;
const PEOPLE_F = `${HEAD}in vec3 vColor; out vec4 color; void main() { color = vec4(vColor, 1.); }`;
const SHADOW_V = `${HEAD}${STATE}
uniform mat4 uView; uniform float uLong, uGrow, uWeak, uRare; uniform vec2 uAway; uniform vec4 uFree;
layout(location=0) in vec2 aCorner; layout(location=3) in vec4 aPlace; layout(location=6) in vec4 aState; out vec2 vAt; out float vDark;
void main() {
  vec4 foot = uView * vec4(aPlace.x, 0., aPlace.y, 1.); float free = 1. - uFree.z * (1. - smoothstep(uFree.x, uFree.y, (uFree.w > .5 ? -foot.y : foot.x) / foot.w));
  float s = state(aState), up = step(.5, s), tall = aPlace.z * uGrow * (1. + uRare * s) * free, far = tall * uLong * mix(.6, 1., s); vec2 side = vec2(-uAway.y, uAway.x), p = aPlace.xy + uAway * (aCorner.y * far - .06) + side * aCorner.x * tall * mix(.66, .64, s);
  vAt = vec2((aPlace.w + .5 - aCorner.x * .98) / ${LOOKS.length}., up > .5 ? .5 - aCorner.y * .5 : 1. - aCorner.y * .3); vDark = mix(uWeak, 1., s); gl_Position = uView * vec4(p.x, 0., p.y, 1.);
}`;
const SHADOW_F = `${HEAD}uniform sampler2D uShapes; in vec2 vAt; in float vDark; out vec4 color; void main() { color = vec4(smoothstep(.25, .75, texture(uShapes, vAt).r) * vDark); }`;
const SAND_V = `${HEAD}uniform mat4 uView; layout(location=0) in vec2 aCorner; out vec2 vAt; void main() { vAt = aCorner * 420.; gl_Position = uView * vec4(vAt.x, 0., vAt.y, 1.); }`;
const SAND_F = `${HEAD}
uniform sampler2D uGrain, uMask; uniform vec2 uScreen; uniform vec3 uLit, uDark; uniform float uFine, uSize; in vec2 vAt; out vec4 color;
void main() {
  // Three sizes of relief: long dunes far around the crowd, soft waves, and wind ripples that only show from close by.
  vec2 p = vAt / uSize; float warp = texture(uGrain, p * .11 + .3).r - .5, dune = sin(p.y * 5.2 + p.x * 1.9 + warp * 3.4), crest = smoothstep(-.2, 1., dune) - smoothstep(.72, 1., dune) * 1.1, edge = smoothstep(.75, 1.25, length(p * vec2(.95, 1.1)));
  float soft = texture(uGrain, mat2(.8, .6, -.6, .8) * vAt * .013).r - .5, ripple = texture(uGrain, vAt * vec2(.045, .06) + soft * .12).g - .5, grain = texture(uGrain, vAt * .41).b - .5, m = texture(uMask, gl_FragCoord.xy / uScreen).r;
  float k = 1. + .11 * soft + .2 * edge * (crest - .3) + uFine * (.17 * ripple + .1 * grain); vec3 lit = uLit * k; lit = mix(lit, lit * vec3(1.05, 1.12, 1.2), clamp((k - 1.) * 4., 0., 1.));
  color = vec4(mix(lit, uDark * (1. + .5 * (k - 1.)), m), 1.);
}`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
export const INKS = { lit: "#e06c43", dark: "#712037" };
const CLOTH: Record<(typeof LOOKS)[number], [string[], string[]]> = {
  kandura: [["#ffffff", "#fbf6ee", "#ffffff", "#e9e2d6"], ["#ffffff", "#ffffff", "#d8443c", "#f4efe6"]], abaya: [["#2a1420", "#35182a", "#231826", "#4a2236"], ["#2a1420", "#35182a", "#231826", "#e8dccb"]],
  shirt: [["#f7f3ec", "#51689c", "#ffffff", "#dfe6ec", "#c9d3dd", "#f3dcc4"], ["#33405e", "#5b4a43", "#8b7a66", "#262b3a"]], dress: [["#f4c9d2", "#8d2f55", "#f7f3ec", "#51689c", "#ffffff", "#5e3f77"], ["#33405e"]],
  worker: [["#ffd23c", "#ffd23c", "#ff9a2e"], ["#2f4470", "#3a4a66"]], child: [["#ffd23c", "#ffffff", "#f4c9d2", "#7f9bd0", "#ffffff"], ["#33405e", "#7a5a48"]],
};
const SKIN = ["#c98f63", "#a86c45", "#e0ae84", "#7c4a30", "#b97d54"].map(rgb);

/** A tile of sand: soft waves in red, wind ripples in green, single grains in blue. It repeats without a seam. */
function grain(): HTMLCanvasElement {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n;
  const ctx = c.getContext("2d")!, img = ctx.createImageData(n, n), roll = dice(3);
  const layer = (cells: number) => { const g = Float32Array.from({ length: cells * cells }, () => roll() * 2 - 1), at = (x: number, y: number) => g[(y % cells) * cells + (x % cells)], ease = (t: number) => t * t * (3 - 2 * t); return (x: number, y: number) => { const u = (x / n) * cells, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const big = layer(3), mid = layer(7), small = layer(17), bend = layer(5), split = layer(11);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, wave = (y / n) * 13 + bend(x, y) * 1.5 + split(x, y) * 0.55, r = Math.sin(wave * Math.PI * 2);
    img.data[i] = 128 + (big(x, y) * 0.6 + mid(x, y) * 0.3 + small(x, y) * 0.12) * 125; img.data[i + 1] = 128 + (r > 0 ? r ** 0.7 : -((-r) ** 1.3)) * 88 * (0.75 + 0.35 * mid(y, x)); img.data[i + 2] = roll() * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return c;
}

/** The parts of the picture that are kept free for text, as a share of its width and height. */
export type Stage = { left: number; top: number; tall: boolean };
export class Scene {
  private gl: WebGL2RenderingContext; private canvas: HTMLCanvasElement; private people: Program; private shadow: Program; private sand: Program;
  private far: Mesh; private bodies: { mesh: Mesh; buffer: WebGLBuffer; count: number; few: number }[]; private quads: WebGLVertexArrayObject; private ground: WebGLVertexArrayObject;
  private fixed: WebGLBuffer; private moving: WebGLBuffer; private shapes: WebGLTexture; private grains: WebGLTexture; private mask: { frame: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number };
  private still: Float32Array; private state: Float32Array; private place: Float32Array; private base = new Float32Array(0); private view = new Float32Array(16);
  private frame = 0; private last = 0; private time = 0; private busyTill = 0; private sharp = 1.75; private slow = 0;
  private at = { x: 0, z: 0, zoom: 1, long: 1.2, rare: 0 }; private to = { x: 0, z: 0, zoom: 1, long: 1.2, rare: 0 }; private wide = { w: 60, d: 60 }; private target = 0; private laid = 0; private tau = 0.55;
  calm = false; stage: Stage = { left: 0, top: 0, tall: false };
  onPlace: (x: number, y: number, zoom: number) => void = () => {};

  constructor(canvas: HTMLCanvasElement, private town: Town) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    const n = town.age.length; this.still = new Float32Array(n * 14); this.state = new Float32Array(n * 4).fill(1); this.place = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) this.state[i * 4 + 2] = -9;
    this.people = this.program(PEOPLE_V, PEOPLE_F); this.shadow = this.program(SHADOW_V, SHADOW_F); this.sand = this.program(SAND_V, SAND_F);
    this.fixed = gl.createBuffer()!; this.moving = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fixed); gl.bufferData(gl.ARRAY_BUFFER, this.still.byteLength, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, this.moving); gl.bufferData(gl.ARRAY_BUFFER, this.state, gl.DYNAMIC_DRAW);
    this.far = this.mesh(peg(), this.fixed, 56, this.moving, 16); this.bodies = near().map((b) => { const buffer = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, MOST * 72, gl.DYNAMIC_DRAW); return { mesh: this.mesh(b, buffer, 72, buffer, 72, 56), buffer, count: 0, few: 0 }; });
    this.quads = this.flat([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1], true); this.ground = this.flat([-1, -1, 1, -1, -1, 1, 1, 1], false);
    this.shapes = this.picture(outlines(), false); this.grains = this.picture(grain(), true);
    const tex = gl.createTexture()!; this.mask = { frame: gl.createFramebuffer()!, tex, w: 0, h: 0 };
    gl.bindVertexArray(null);
  }

  private program(v: string, f: string): Program {
    const gl = this.gl, id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
      gl.attachShader(id, s);
    }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Link error");
    const found = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private instance(fixed: WebGLBuffer, wide: number, moving: WebGLBuffer, step: number, from = 0) {
    const gl = this.gl;
    for (const [at, size, b, stride, offset] of [[3, 4, fixed, wide, 0], [4, 3, fixed, wide, 16], [5, 3, fixed, wide, 28], [7, 4, fixed, wide, 40], [6, 4, moving, step, from]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(at, 1); }
  }
  /** Corners that are the same are stored once. */
  private mesh(b: Body, fixed: WebGLBuffer, wide: number, moving: WebGLBuffer, step: number, from = 0): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!, seen = new Map<string, number>(), data: number[] = [], index: number[] = [];
    b.tone.forEach((t, i) => { const v = [...b.pos.slice(i * 3, i * 3 + 3), ...b.normal.slice(i * 3, i * 3 + 3), t].map((x) => Math.round(x * 1e4) / 1e4), k = v.join(); if (!seen.has(k)) { seen.set(k, data.length / 7); data.push(...v); } index.push(seen.get(k)!); });
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([at, size, offset]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset); });
    this.instance(fixed, wide, moving, step, from);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: index.length, indexed: true };
  }
  private flat(corners: number[], many: boolean) {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (many) this.instance(this.fixed, 56, this.moving, 16); gl.bindVertexArray(null); return vao;
  }
  private picture(c: HTMLCanvasElement, repeat: boolean) {
    const gl = this.gl, tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  }

  /** Spreads everyone over a field that has the shape of the free part of the screen. `middle` stands near its centre. */
  private lay(aspect: number) {
    if (Math.abs(aspect - this.laid) < 0.04) return;
    this.laid = aspect;
    const n = this.town.age.length, roll = dice(11), spots: [number, number, number][] = [], area = n * GAP * GAP * 1.2, d = Math.sqrt(area / aspect), w = area / d, row = GAP * 0.92;
    for (let z = -d * 0.62, j = 0; z < d * 0.62; z += row, j++) for (let x = -w * 0.62 + (j % 2) * GAP * 0.5; x < w * 0.62; x += GAP) {
      const px = x + (roll() - 0.5) * GAP * 0.85, pz = z + (roll() - 0.5) * GAP * 0.85, u = (px / w) * 2, v = (pz / d) * 2, a = Math.atan2(v, u);
      const drift = Math.sin(px * 0.21 + 1.3 * Math.sin(pz * 0.17)) + Math.sin(pz * 0.26 + 1.1 * Math.sin(px * 0.13 + 2));
      spots.push([px + 0.5 * Math.cos(pz * 0.31 + px * 0.07), pz + 0.4 * drift, (Math.abs(u) ** 2.4 + Math.abs(v) ** 2.4) ** (1 / 2.4) + 0.035 * Math.sin(a * 3 + 1) + 0.02 * drift + (roll() ** 3) * 0.24]);
    }
    spots.sort((a, b) => a[2] - b[2]); spots.length = n;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const nearest = (x: number, z: number) => spots.reduce((b, s, i) => (Math.hypot(s[0] - x, s[1] - z) < Math.hypot(spots[b][0] - x, spots[b][1] - z) ? i : b), 0), k = nearest(-w * 0.03, d * 0.07);
    [spots[k], spots[this.target]] = [spots[this.target], spots[k]];
    this.wide = { w, d }; this.base = Float32Array.from(spots.flatMap(([x, z]) => [x, z])); this.dress();
  }
  private dress() {
    // Nobody sits on the shadow of the person in the middle of the attention.
    const tx = this.base[this.target * 2], tz = this.base[this.target * 2 + 1], ax = Math.cos(ANGLE), az = -Math.sin(ANGLE);
    for (let i = 0; i < this.town.age.length; i++) {
      let x = this.base[i * 2], z = this.base[i * 2 + 1]; const dx = x - tx, dz = z - tz, along = dx * ax + dz * az, side = -dx * az + dz * ax, room = along > -1.5 && along < 7.2 ? 1.25 * Math.min(1, (along + 1.5) / 0.9, (7.2 - along) / 1.6) : 0;
      if (i !== this.target && Math.abs(side) < room * 2) { const go = Math.sign(side || 1) * (room + Math.abs(side) / 2) - side; x -= go * az; z += go * ax; }
      this.place[i * 2] = x; this.place[i * 2 + 1] = z;
    }
    const gl = this.gl, t = this.town, pickOne = <A,>(list: A[], i: number) => list[(i * 2654435761 >>> 7) % list.length];
    for (let i = 0; i < t.age.length; i++) {
      const look = lookOf(t, i), [a, b] = CLOTH[LOOKS[look]], skin = pickOne(SKIN, i * 3 + 1);
      this.still.set([this.place[i * 2], this.place[i * 2 + 1], tallOf(t, i), look, ...rgb(pickOne(a, i + 5)), ...rgb(pickOne(b, i + 9)), ...skin, 0.55 + (((i * 48271) % 1000) / 1000 - 0.5) * 2.2], i * 14);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fixed); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.still); this.gather();
  }
  /** The people close to the camera's aim get a finer body, and so does everyone who still stands when only a few are left. */
  private gather() {
    const gl = this.gl, s = this.state, n = this.town.age.length, x = this.place[this.target * 2], z = this.place[this.target * 2 + 1], lists = this.bodies.map(() => [] as number[]); let up = 0;
    for (let i = 0; i < n; i++) up += s[i * 4 + 1];
    // 2: always fine, 1: fine only when the camera is close, 0: simple. The always fine ones come first in each list.
    for (const kind of [2, 1]) { for (let i = 0; i < n; i++) { const always = up <= 450 && s[i * 4 + 1] === 1, k = always ? 2 : Math.hypot(this.place[i * 2] - x, (this.place[i * 2 + 1] - z) * 1.5) < NEAR ? 1 : 0, list = lists[this.still[i * 14 + 3]]; if (kind === 2) s[i * 4 + 3] = 0; if (k === kind && list.length < MOST) { s[i * 4 + 3] = k; list.push(i); } } if (kind === 2) this.bodies.forEach((b, j) => { b.few = lists[j].length; }); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s);
    lists.forEach((list, k) => { const b = this.bodies[k], data = new Float32Array(list.length * 18); b.count = list.length; list.forEach((i, j) => { data.set(this.still.subarray(i * 14, i * 14 + 14), j * 18); data.set(s.subarray(i * 4, i * 4 + 4), j * 18 + 14); }); gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); });
  }

  /** Moves the attention to one person. */
  aim(person: number, town = this.town) { this.town = town; this.target = person; if (this.laid) this.dress(); this.wake(); }
  /** People near the middle of the field, so that the camera can come close to them. */
  middle(): number[] { const out: number[] = []; for (let i = 0; i < this.town.age.length; i++) if (Math.abs(this.place[i * 2]) < this.wide.w * 0.26 && Math.abs(this.place[i * 2 + 1]) < this.wide.d * 0.2) out.push(i); return out; }
  /** The person closest to a point on the screen, or -1 if there is only sand. */
  pick(px: number, py: number): number {
    const v = this.view, nx = (px / this.canvas.clientWidth) * 2 - 1, ny = 1 - (py / this.canvas.clientHeight) * 2, r = this.canvas.clientWidth / this.canvas.clientHeight; let found = -1, near = 0.05;
    for (let i = 0; i < this.town.age.length; i++) { const x = this.place[i * 2], z = this.place[i * 2 + 1], y = this.still[i * 14 + 2] * 0.5, w = v[3] * x + v[7] * y + v[11] * z + v[15], d = Math.hypot(((v[0] * x + v[4] * y + v[8] * z + v[12]) / w - nx) * r, (v[1] * x + v[5] * y + v[9] * z + v[13]) / w - ny); if (d < near) { near = d; found = i; } }
    return found;
  }
  /** Everyone in the list stands, the others sit down. The change runs towards the person, or away from them when people get up again. */
  stand(who: number[] | null, close = false) {
    const up = new Uint8Array(this.town.age.length).fill(who ? 0 : 1); who?.forEach((i) => { up[i] = 1; });
    const x = this.place[this.target * 2], z = this.place[this.target * 2 + 1], most = Math.hypot(this.wide.w, this.wide.d) * 0.55, s = this.state, now = this.time; let end = now;
    for (let i = 0; i < up.length; i++) {
      const k = Math.max(0, Math.min(1, (now - s[i * 4 + 2]) / 0.45)), is = s[i * 4] + (s[i * 4 + 1] - s[i * 4]) * k * k * (3 - 2 * k); if (s[i * 4 + 1] === up[i]) continue;
      const r = Math.min(1, Math.hypot(this.place[i * 2] - x, this.place[i * 2 + 1] - z) / most), wait = this.calm ? -9 : (up[i] ? r * 0.7 : (1 - r) * 0.85) + ((i * 37) % 100) / 900;
      s[i * 4] = is; s[i * 4 + 1] = up[i]; s[i * 4 + 2] = now + wait; end = Math.max(end, now + wait + 0.45);
    }
    const n = who ? who.length : up.length; this.gather(); this.busyTill = end;
    // The more is said, the lower the sun and the longer the shadow.
    const few = Math.min(1, Math.log(up.length / Math.max(1, n)) / Math.log(2500)), long = 1.15 + 2.5 * few;
    this.to = close ? { x: x + 1.7, z: z - 1.2, zoom: this.stage.tall ? 13 : 8.6, long: 3.3, rare: 0 } : { x: 0, z: 0, zoom: 1, long, rare: 2.7 * few }; this.tau = close ? 0.75 : 0.5; this.wake();
  }
  /** Starts close to the person, before the view opens to the whole crowd. */
  begin() { const x = this.place[this.target * 2], z = this.place[this.target * 2 + 1]; if (!this.calm) this.at = { x: x + 1.7, z: z - 1.2, zoom: this.stage.tall ? 13 : 8.6, long: 1.5, rare: 0 }; this.to = { x: 0, z: 0, zoom: 1, long: 1.15, rare: 0 }; this.tau = 0.9; this.wake(); }
  ready() { return this.laid > 0; }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  private tick = (now: number) => {
    this.frame = 0;
    const gap = now - this.last, dt = Math.min(0.1, gap / 1000), a = this.at, t = this.to, k = this.calm ? 1 : 1 - Math.exp(-dt / this.tau); this.last = now; this.time += dt;
    // The zoom moves on a logarithmic scale, so it feels the same from far away and from close by.
    a.zoom = Math.exp(Math.log(a.zoom) + (Math.log(t.zoom) - Math.log(a.zoom)) * k); a.long += (t.long - a.long) * k; a.rare += (t.rare - a.rare) * k; const f = a.zoom > 1.02 || t.zoom > 1.02 ? Math.min(1, k * 1.25) : 1; a.x += (t.x - a.x) * f; a.z += (t.z - a.z) * f;
    const busy = this.time < this.busyTill + 0.1 || Math.abs(Math.log(a.zoom / t.zoom)) > 0.002 || Math.abs(a.long - t.long) > 0.004;
    this.slow = busy && gap > 30 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 14 && this.sharp > 0.75) { this.sharp = Math.max(0.75, Math.min(this.sharp, window.devicePixelRatio || 1) * 0.8); this.slow = 0; }
    this.draw(); if (busy && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private camera(aspect: number) {
    const { left, top } = this.stage, free = 1 - left, a = this.at, cp = Math.cos(PITCH), sp = Math.sin(PITCH), tall = (this.wide.d * sp) / 2, half = this.wide.w / 2, fit = Math.max((tall * 1.17) / (1 - top), (half * 1.04) / (aspect * free));
    const dist = (LENS * fit) / a.zoom, z = [0, sp, cp], x = [1, 0, 0], y = [0, cp, -sp], eye = [a.x + z[0] * dist, z[1] * dist, a.z + z[2] * dist], near = Math.max(0.5, dist * 0.35), far = dist * 2.4, p = (far + near) / (near - far), q = (2 * far * near) / (near - far), v = this.view, dot = (r: number[]) => r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2];
    for (let i = 0; i < 3; i++) { v[i * 4] = (x[i] * LENS) / aspect - left * z[i]; v[i * 4 + 1] = y[i] * LENS + top * z[i]; v[i * 4 + 2] = z[i] * p; v[i * 4 + 3] = -z[i]; }
    v[12] = (-dot(x) * LENS) / aspect + left * dot(z); v[13] = -dot(y) * LENS - top * dot(z); v[14] = -dot(z) * p + q; v[15] = dot(z);
  }
  private draw() {
    const { gl, canvas } = this, ratio = Math.min(this.sharp, window.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio)), n = this.town.age.length;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.lay((((w / h) * (1 - this.stage.left)) / (1 - this.stage.top)) * Math.sin(PITCH) * 1.04); this.camera(w / h);
    const m = this.mask;
    if (m.w !== w || m.h !== h) {
      m.w = w; m.h = h; gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    }
    gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, m.frame); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
    const near = Math.min(1, Math.max(0, Math.log(this.at.zoom) / Math.log(5))), grow = 1.55 - 0.55 * near, rare = this.at.rare * (1 - near), s = this.shadow, edge = Math.max(this.stage.left, this.stage.top) * 2 - 1, close = this.at.zoom > 1.8, free: [number, number, number, number] = [edge + (this.stage.top > 0 ? 0.06 : -0.08), edge + (this.stage.top > 0 ? 0.22 : 0.05), edge > -1 ? Math.min(1, near * 6) : 0, this.stage.top > 0 ? 1 : 0]; gl.useProgram(s.id); gl.uniformMatrix4fv(s.at("uView"), false, this.view); gl.uniform1f(s.at("uTime"), this.time); gl.uniform1f(s.at("uLong"), this.at.long * LONG); gl.uniform1f(s.at("uGrow"), grow); gl.uniform1f(s.at("uRare"), rare); gl.uniform4f(s.at("uFree"), ...free); gl.uniform1f(s.at("uWeak"), 0.2 + 0.3 * near); gl.uniform2f(s.at("uAway"), Math.cos(ANGLE), -Math.sin(ANGLE));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shapes); gl.uniform1i(s.at("uShapes"), 0); gl.bindVertexArray(this.quads); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const g = this.sand, lit = rgb(INKS.lit), dark = rgb(INKS.dark); gl.useProgram(g.id); gl.uniformMatrix4fv(g.at("uView"), false, this.view); gl.uniform2f(g.at("uScreen"), w, h); gl.uniform3fv(g.at("uLit"), lit); gl.uniform3fv(g.at("uDark"), dark); gl.uniform1f(g.at("uFine"), near); gl.uniform1f(g.at("uSize"), this.wide.w * 0.5);
    gl.bindTexture(gl.TEXTURE_2D, this.grains); gl.uniform1i(g.at("uGrain"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.uniform1i(g.at("uMask"), 1); gl.bindVertexArray(this.ground); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST); const p = this.people, tx = this.place[this.target * 2], tz = this.place[this.target * 2 + 1], sun = [-Math.cos(ANGLE) * 0.78, 0.5, Math.sin(ANGLE) * 0.78 + 0.18], l = Math.hypot(...sun);
    gl.useProgram(p.id); gl.uniformMatrix4fv(p.at("uView"), false, this.view); gl.uniform1f(p.at("uTime"), this.time); gl.uniform3f(p.at("uSun"), sun[0] / l, sun[1] / l, sun[2] / l); gl.uniform3fv(p.at("uSand"), lit); gl.uniform3fv(p.at("uDark"), dark); gl.uniform1i(p.at("uMask"), 1);
    gl.uniform1f(p.at("uGrow"), grow); gl.uniform1f(p.at("uRare"), rare); gl.uniform4f(p.at("uFree"), ...free); gl.uniform1f(p.at("uNear"), near); gl.uniform1f(p.at("uCut"), close ? 0.5 : 1.5); gl.uniform1f(p.at("uClose"), 0); gl.bindVertexArray(this.far.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.far.count, gl.UNSIGNED_SHORT, 0, n);
    gl.uniform1f(p.at("uClose"), 1); for (const b of this.bodies) if (close ? b.count : b.few) { gl.bindVertexArray(b.mesh.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.mesh.count, gl.UNSIGNED_SHORT, 0, close ? b.count : b.few); }
    gl.bindVertexArray(null);
    const v = this.view, y = this.still[this.target * 14 + 2], q = [0, 1, 3].map((r) => v[r] * tx + v[4 + r] * y + v[8 + r] * tz + v[12 + r]); this.onPlace(((q[0] / q[2] + 1) / 2) * canvas.clientWidth, ((1 - q[1] / q[2]) / 2) * canvas.clientHeight, this.at.zoom);
  }
}
