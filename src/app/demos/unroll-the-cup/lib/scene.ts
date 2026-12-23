import { radiusAt, type Fan, type Size } from "./cup.ts";
import type { Finish } from "./price.ts";

/**
 * A small WebGL2 scene without a library. The printed wall is a real cone that opens:
 * it keeps every length on the paper while the total wrap goes from a full turn to the flat fan.
 */
const HEAD = "#version 300 es\nprecision highp float;\n";
const PLACE = `
uniform vec3 uCentre; uniform float uTilt, uPitch, uDist, uLens, uAspect;
vec3 turnX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c + p.z * s, -p.y * s + p.z * c); }
vec3 seen(vec3 p) { vec3 q = turnX(p, uTilt) - uCentre; return turnX(q, -uPitch) - vec3(0., 0., uDist); }
vec3 facing(vec3 n) { return turnX(turnX(n, uTilt), -uPitch); }
vec4 screen(vec3 q) { const float n = 40., f = 4000.; return vec4(q.x * uLens / uAspect, q.y * uLens, (q.z * (f + n) + 2. * f * n) / (n - f), -q.z); }
`;
const LIGHT = `
const vec3 KEY = normalize(vec3(-.5, .55, .8));
float shade(vec3 n) { return .70 + .34 * max(dot(n, KEY), 0.) + .05 * n.y; }
`;
const WALL_V = `${HEAD}${PLACE}
in vec2 aAt; uniform float uAngle, uIn, uOut, uWrap, uYaw; uniform vec3 uNudge;
out float vTurn, vS; out vec3 vN, vP;
void main() {
  vTurn = (aAt.x - .5) * uAngle; vS = mix(uIn, uOut, aAt.y);
  float sb = uAngle / uWrap, cb = sqrt(max(0., 1. - sb * sb)), th = vTurn / sb + uYaw;
  vec3 p = vec3(vS * sb * sin(th), vS * cb, vS * sb * cos(th));
  vN = facing(vec3(cb * sin(th), -sb, cb * cos(th)));
  vP = seen(p) + uNudge; gl_Position = screen(vP);
}`;
const WALL_F = `${HEAD}${LIGHT}
in float vTurn, vS; in vec3 vN, vP; out vec4 color;
uniform sampler2D uArt, uFoilMap; uniform float uAngle, uIn, uOut, uBend, uFoil, uGloss, uOpen, uShadow, uMid; uniform vec2 uStrip; uniform vec3 uBase, uFoilTone, uShadowTone;
void main() {
  if (uShadow > 0.) { color = vec4(uShadowTone, 1.) * uShadow; return; }
  vec3 n = normalize(vN), eye = normalize(-vP);
  bool back = dot(n, eye) < 0.; if (back) n = -n;
  float light = shade(n);
  if (back) { color = vec4(vec3(.985, .98, .97) * light * .93, 1.); return; }
  vec2 shaped = vec2(vTurn / uAngle + .5, log(uOut / vS) * uMid / uStrip.y);
  vec2 plain = vec2(.5 + vS * sin(vTurn) / uStrip.x, (uOut - vS * cos(vTurn)) / uStrip.y);
  vec2 at = mix(plain, shaped, uBend);
  vec3 ink = texture(uArt, at).rgb; float foil = texture(uFoilMap, at).r * uFoil;
  float in1 = step(0., at.x) * step(at.x, 1.) * step(at.y, 1.);
  ink = mix(uBase, ink, in1); foil *= in1;
  vec3 r = reflect(-eye, n);
  float streak = .5 + .5 * sin(r.x * 5.5 + r.y * 7. + 1.2); streak = smoothstep(.15, .95, streak);
  vec3 metal = uFoilTone * (.62 + .62 * streak) + vec3(.35) * pow(max(dot(r, KEY), 0.), 14.);
  vec3 c = mix(ink * light, metal * mix(1., light, .5), foil);
  c += uGloss * (1. - foil) * (.55 * pow(max(dot(r, KEY), 0.), 38.) + .10 * smoothstep(.25, .9, streak) * (1. - uOpen));
  float edge = uAngle * .5 - abs(vTurn);
  c *= 1. - .35 * (1. - uOpen) * (1. - smoothstep(0., .45 / vS, edge));
  c *= 1. - .16 * (1. - uOpen) * smoothstep(uOut - 5., uOut, vS);
  color = vec4(c, 1.);
}`;
const BODY_V = `${HEAD}${PLACE}
in vec3 aPos, aNormal, aTone; uniform vec3 uMove; out vec3 vN, vP, vTone;
void main() { vP = seen(aPos + uMove); vN = facing(aNormal); vTone = aTone; gl_Position = screen(vP); }`;
const BODY_F = `${HEAD}${LIGHT}
in vec3 vN, vP, vTone; out vec4 color;
void main() { vec3 n = normalize(vN); if (dot(n, -vP) < 0.) n = -n; color = vec4(vTone * shade(n), 1.); }`;
const SHADE_V = `${HEAD}${PLACE}
in vec3 aPos; uniform float uFloor, uRound; out vec2 vAt;
void main() { vAt = aPos.xz; gl_Position = screen(seen(vec3(aPos.x * uRound * 2.4 + uRound * .35, uFloor, aPos.z * uRound * 2.4 - uRound * .1))); }`;
const SHADE_F = `${HEAD}
in vec2 vAt; uniform float uAlpha; uniform vec3 uShadowTone; out vec4 color;
void main() { float d = length(vAt); float a = uAlpha * smoothstep(1., .32, d); color = vec4(uShadowTone * a, a); }`;

type Program = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const PITCH = 0.21, LENS = 4.2, OPEN_MS = 1900;
/** The side with the English name faces you first, turned a little so the cup looks round. */
export const FRONT = Math.PI / 2 - 0.14;

export type Look = { base: string; ink: string; finish: Finish; shadow: string };
/** Where the flat sheet sits on the canvas, in CSS pixels: the fan centre and the scale. */
export type FlatView = { x: number; y: number; scale: number };

export class Scene {
  private gl: WebGL2RenderingContext;
  private wall: Program; private body: Program; private shade: Program;
  private grid: Mesh; private quad: Mesh; private cup: Mesh | null = null;
  private art: WebGLTexture; private foil: WebGLTexture;
  private size: Size | null = null; private fan: Fan | null = null; private look: Look | null = null;
  private frame = 0; private last = 0; private ready = false;
  private open = 1; private from = 1; private to = 1; private began = 0;
  private bend = 1; private bendTo = 1;
  yaw = FRONT; private speed = 0;
  readonly calm: boolean;
  private canvas: HTMLCanvasElement;
  onRest: (flat: boolean) => void = () => {};
  onTurn: (yaw: number) => void = () => {};

  constructor(canvas: HTMLCanvasElement, calm: boolean) {
    this.canvas = canvas; this.calm = calm;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    this.wall = this.program(WALL_V, WALL_F, ["aAt"]);
    this.body = this.program(BODY_V, BODY_F, ["aPos", "aNormal", "aTone"]);
    this.shade = this.program(SHADE_V, SHADE_F, ["aPos"]);
    this.grid = this.wallMesh(160, 12);
    this.quad = this.mesh([[-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]], [3], [0, 1, 2, 0, 2, 3]);
    this.art = this.texture(); this.foil = this.texture();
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
    const gl = this.gl, vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    data.forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }
  private wallMesh(nx: number, ny: number): Mesh {
    const at: number[] = [], index: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) at.push(i / nx, j / ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    return this.mesh([at], [2], index);
  }
  /** The plain inner cup, turned on a lathe: foot, wall, rolled rim, inside and the drink. */
  private cupMesh(c: Size, floor: number): Mesh {
    const paper = [0.985, 0.98, 0.97], drink = [0.72, 0.43, 0.22], level = c.height - 7, rim = 2;
    const roll = Array.from({ length: 9 }, (_, i) => { const a = -0.6 + (i / 8) * (Math.PI + 1.2); return [c.top / 2 + 0.1 + rim * Math.cos(a), c.height - rim + rim * Math.sin(a)]; });
    const parts: { line: number[][]; tone: number[]; flat?: boolean }[] = [
      { line: [[c.bottom / 2 - 2.5, 3], [c.bottom / 2 - 2, 0], [radiusAt(c, 0) - 0.7, 0]], tone: paper, flat: true },
      { line: [[radiusAt(c, 0) - 0.7, 0], [radiusAt(c, c.height - 3) - 0.7, c.height - 3]], tone: paper },
      { line: roll, tone: paper },
      { line: [[c.top / 2 - 1.6, c.height - rim], [radiusAt(c, level) - 1.6, level]], tone: paper.map((v) => v * 0.9) },
      { line: [[radiusAt(c, level) - 1.6, level], [radiusAt(c, level) - 4, level]], tone: drink.map((v) => v * 0.8), flat: true },
      { line: [[radiusAt(c, level) - 4, level], [0, level]], tone: drink, flat: true },
    ];
    const pos: number[] = [], nor: number[] = [], ton: number[] = [], index: number[] = [], n = 72;
    for (const p of parts) {
      const start = pos.length / 3;
      p.line.forEach(([r, y], k) => {
        const a = p.line[Math.max(0, k - 1)], b = p.line[Math.min(p.line.length - 1, k + 1)];
        const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * Math.PI * 2;
          pos.push(r * Math.sin(t), floor + y, r * Math.cos(t));
          nor.push((dy / l) * Math.sin(t), -dr / l, (dy / l) * Math.cos(t));
          ton.push(...p.tone);
        }
      });
      for (let k = 0; k < p.line.length - 1; k++) for (let i = 0; i < n; i++) { const a = start + k * (n + 1) + i, b = a + n + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    return this.mesh([pos, nor, ton], [3, 3, 3], index);
  }
  private texture(): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  private upload(t: WebGLTexture, c: HTMLCanvasElement) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  /** How sharp the strip should be drawn for this graphics card. */
  sharpness(f: Fan) { return Math.min(14, Math.min(4096, this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number) / f.stripW); }

  show(size: Size, fan: Fan, look: Look, art: HTMLCanvasElement, foil: HTMLCanvasElement | null) {
    if (this.size?.id !== size.id) this.cup = this.cupMesh(size, size.bottom / 2 / ((size.top - size.bottom) / 2 / size.height));
    this.size = size; this.fan = fan; this.look = look;
    this.upload(this.art, art);
    if (foil) this.upload(this.foil, foil);
    if (!this.ready) { this.ready = true; this.roll(false); }
    this.wake();
  }
  /** Opens the cup into a flat sheet, or rolls the sheet back into a cup. */
  roll(flat: boolean) {
    this.from = this.open; this.to = flat ? 1 : 0; this.began = performance.now(); this.speed = 0;
    if (this.calm) { this.open = this.to; this.from = this.to; this.onRest(flat); }
    this.wake();
  }
  shape(on: boolean) { this.bendTo = on ? 1 : 0; if (this.calm) this.bend = this.bendTo; this.wake(); }
  turn(by: number, speed = 0) { this.yaw += by; this.speed = this.calm ? 0 : speed; this.onTurn(this.yaw); this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  private tick = (now: number) => {
    this.frame = 0;
    const dt = Math.min(50, now - this.last); this.last = now;
    let busy = false;
    if (this.open !== this.to) {
      const t = Math.min(1, Math.max(0, (now - this.began) / OPEN_MS));
      this.open = t === 1 ? this.to : mix(this.from, this.to, inOut(t));
      if (t === 1) this.onRest(this.to === 1); else busy = true;
    }
    if (Math.abs(this.bend - this.bendTo) > 0.002) { this.bend += (this.bendTo - this.bend) * (1 - Math.exp(-dt / 110)); busy = true; } else this.bend = this.bendTo;
    if (Math.abs(this.speed) > 0.00005) { this.yaw += this.speed * dt; this.speed *= Math.exp(-dt / 260); this.onTurn(this.yaw); busy = true; }
    this.draw();
    if (busy) this.frame = requestAnimationFrame(this.tick);
  };

  /** Distance at which the flat sheet fits, with room at the sides for the measurements. */
  private flatDist(aspect: number) {
    const f = this.fan!, w = Math.max(200, this.canvas.clientWidth);
    return LENS * Math.max((f.height / 2) * 1.5, ((f.width / 2) * (w / (w - 92))) / aspect);
  }
  private camera(aspect: number) {
    const f = this.fan!, s = this.size!, e = this.open;
    const alpha = Math.asin(f.angle / (2 * Math.PI));
    const wrap = mix(2 * Math.PI, f.angle, e), beta = Math.asin(Math.min(1, f.angle / wrap));
    const tall = mix(s.height, 135, 0.45) * 0.64;
    const closed = LENS * Math.max(tall, (tall * 0.86) / aspect) + s.top / 2;
    const flat = this.flatDist(aspect);
    const midY = f.mid * Math.cos(alpha) + s.height * 0.015;
    return {
      wrap, tilt: beta - alpha + alpha * e, pitch: PITCH * (1 - smooth(0, 0.8, e)), dist: mix(closed, flat, e),
      centre: [0, mix(midY, (f.outer + f.inner * Math.cos(f.angle / 2)) / 2, e), 0] as [number, number, number],
    };
  }
  flatView(width: number, height: number): FlatView | null {
    if (!this.fan) return null;
    const f = this.fan;
    const scale = (LENS / this.flatDist(width / height)) * (height / 2);
    return { x: width / 2, y: height / 2 + ((f.outer + f.inner * Math.cos(f.angle / 2)) / 2) * scale, scale };
  }

  draw() {
    const { gl, canvas, fan: f, size: s, look } = this;
    if (!f || !s || !look || !this.cup) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const e = this.open, cam = this.camera(w / h);
    const begin = (p: Program, tilt: number) => {
      gl.useProgram(p.id);
      gl.uniform3f(p.at("uCentre"), ...cam.centre); gl.uniform1f(p.at("uTilt"), tilt); gl.uniform1f(p.at("uPitch"), cam.pitch);
      gl.uniform1f(p.at("uDist"), cam.dist); gl.uniform1f(p.at("uLens"), LENS); gl.uniform1f(p.at("uAspect"), w / h);
      gl.uniform3f(p.at("uShadowTone"), ...rgb(look.shadow));
    };
    const paint = (m: Mesh) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const floor = s.bottom / 2 / ((s.top - s.bottom) / 2 / s.height);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    if (e < 0.99) {
      begin(this.shade, 0);
      gl.uniform1f(this.shade.at("uFloor"), floor); gl.uniform1f(this.shade.at("uRound"), s.bottom / 2); gl.uniform1f(this.shade.at("uAlpha"), 0.85 * (1 - smooth(0, 0.5, e)));
      paint(this.quad);
    }
    const wall = this.wall;
    const setWall = () => {
      begin(wall, cam.tilt);
      // While it opens, the sheet turns so that its middle faces you.
      const around = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
      gl.uniform1f(wall.at("uYaw"), around * (1 - smooth(0, 0.6, e)));
      gl.uniform1f(wall.at("uAngle"), f.angle); gl.uniform1f(wall.at("uIn"), f.inner); gl.uniform1f(wall.at("uOut"), f.outer); gl.uniform1f(wall.at("uWrap"), cam.wrap);
      gl.uniform1f(wall.at("uMid"), f.mid); gl.uniform2f(wall.at("uStrip"), f.stripW, f.stripH); gl.uniform1f(wall.at("uBend"), this.bend); gl.uniform1f(wall.at("uOpen"), e);
      gl.uniform3f(wall.at("uBase"), ...rgb(look.base)); gl.uniform1f(wall.at("uGloss"), look.finish === "gloss" ? 1 : 0.06);
      gl.uniform1f(wall.at("uFoil"), look.finish === "gold" || look.finish === "silver" ? 1 : 0);
      if (look.finish === "silver") gl.uniform3f(wall.at("uFoilTone"), 0.8, 0.82, 0.86); else gl.uniform3f(wall.at("uFoilTone"), 0.92, 0.7, 0.3);
      gl.uniform1i(wall.at("uArt"), 0); gl.uniform1i(wall.at("uFoilMap"), 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.foil); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.art);
    };
    if (e > 0.5) { setWall(); gl.uniform1f(wall.at("uShadow"), smooth(0.5, 1, e)); gl.uniform3f(wall.at("uNudge"), 2.5, -4.5, 0); paint(this.grid); }

    gl.enable(gl.DEPTH_TEST);
    if (e < 0.97) {
      // The bare inner cup stays behind and slides out of view.
      begin(this.body, 0);
      gl.uniform3f(this.body.at("uMove"), 0, -smooth(0.15, 1, e) * 330, -smooth(0, 0.7, e) * 170);
      paint(this.cup);
    }
    setWall(); gl.uniform1f(wall.at("uShadow"), 0); gl.uniform3f(wall.at("uNudge"), 0, 0, 0); paint(this.grid);
    gl.bindVertexArray(null);
  }
}
