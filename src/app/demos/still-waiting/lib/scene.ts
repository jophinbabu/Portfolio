import { bar, cabin, cloud, doll, hand, house, letter, LIFT, phone, TRAY, UP, WINE } from "./house.ts";
import type { Dress } from "./house.ts";
import { screen, sheet } from "./paint.ts";
import { clamp, ease, mix, STRIDE } from "./shape.ts";
import type { Maker, V } from "./shape.ts";

/** Draws the doll's house and plays what happens to a message. WebGL2 without a library. */
export type Spot = "lab" | "post" | "records" | "xray" | "gate";
export type Play = { from: Spot; stop: Spot; to: "doctor" | "city"; behind: number; asleep: boolean; screen: { kind: "value" | "picture"; name: string; value: string; unit: string; high: boolean } };
export type Step = "walk" | "stuck" | "fixed" | "done";
const HEAD = "#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\n";
const V_MAIN = `${HEAD}uniform mat4 uView, uSun, uBody; uniform float uLamps[9]; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec4 aMore;
out vec3 vNormal; out vec4 vColor; out vec2 vAt; out float vLamp; out vec3 vSun; flat out float vSheet;
void main() { vec4 p = uBody * vec4(aPos, 1.); vNormal = mat3(uBody) * aNormal; vColor = aColor; vAt = aMore.xy; vSheet = aMore.z; vLamp = uLamps[int(aMore.w + .5)]; vSun = (uSun * p).xyz * .5 + .5; gl_Position = uView * p; }`;
const F_MAIN = `${HEAD}uniform sampler2D uSheet, uScreen; uniform sampler2DShadow uShade; uniform vec3 uLight; in vec3 vNormal; in vec4 vColor; in vec2 vAt; in float vLamp; in vec3 vSun; flat in float vSheet; out vec4 color;
void main() {
  vec3 base = vColor.rgb, n = normalize(vNormal); if (vSheet > 1.5) base = texture(uScreen, vAt).rgb; else if (vSheet > .5) base *= texture(uSheet, vAt, -.4).rgb;
  float sun = max(dot(n, uLight), 0.), lit = .5 * (texture(uShade, vSun + vec3(-.0005, .0004, 0.)) + texture(uShade, vSun + vec3(.0005, -.0004, 0.)));
  vec3 c = base * (mix(vec3(.5, .37, .46), vec3(.75, .69, .71), n.y * .5 + .5) * vLamp + vec3(.64, .57, .49) * sun * lit * mix(.55, 1., vLamp));
  // Lacquer on everything that is made of wood.
  if (vSheet < .5) c += vec3(1., .95, .88) * (.34 * lit * pow(max(dot(n, normalize(uLight + vec3(0., 0., 1.))), 0.), 48.) + .09 * pow(1. - clamp(n.z, 0., 1.), 3.)) * vLamp;
  color = vec4(mix(c, base * 1.06, vColor.a), 1.);
}`;
const V_SHADE = `${HEAD}uniform mat4 uSun, uBody; layout(location=0) in vec3 aPos; void main() { gl_Position = uSun * uBody * vec4(aPos, 1.); }`, F_SHADE = `${HEAD}void main() {}`;
type Program = { id: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
type Doll = { body: Mesh; arm: Mesh; at: V; turn: number; tilt: number; hop: number; squash: number; arms: [number, number]; out: number; lamp: number };
type Letter = { at: V; turn: number; size: number; good: boolean };

const LIGHT = ((v: V) => { const l = Math.hypot(...v); return v.map((x) => x / l) as V; })([-0.36, 0.5, 0.86]);
/** Where the messenger walks. Everybody has to use the lift. */
const WAY: Record<string, V[]> = {
  "lab-post": [[-3.9, 0, 2.15], [-1.98, 0, 2.3]], "post-records": [[-1.98, 0, 2.3], [LIFT.x, 0, 2.2], [LIFT.x, 0.07, LIFT.z], [LIFT.x, UP + 0.07, LIFT.z], [LIFT.x, UP, 2.25], [1.18, UP, 2.4]], "records-doctor": [[1.18, UP, 2.4], [2.5, UP, 2.25], [4.72, UP, 2.35]],
  "post-gate": [[-1.98, 0, 2.3], [0.4, 0, 2.55], [2.5, 0, 2.3], [7.42, 0, 2.3], [7.98, -0.2, 2.35]], "gate-city": [[7.98, -0.2, 2.35], [8.75, -0.2, 2.9], [9.55, -0.2, 2.75]],
  "xray-post": [[3.35, 0, 2.2], [2.5, 0, 2.25], [LIFT.x, 0, 2.2]], "xray-records": [[3.35, 0, 2.2], [2.5, 0, 2.25], [LIFT.x, 0, 2.2], [LIFT.x, 0.07, LIFT.z], [LIFT.x, UP + 0.07, LIFT.z], [LIFT.x, UP, 2.25], [1.18, UP, 2.4]],
};
const START: Record<Spot, V> = { lab: [-3.9, 0, 2.15], post: [-1.98, 0, 2.3], xray: [3.35, 0, 2.2], records: [1.18, UP, 2.4], gate: [7.98, -0.2, 2.35] };
/** The stations between two places, in order. */
const route = (a: Spot, b: Spot | "doctor" | "city"): string[] => { const line: string[] = b === "gate" || b === "city" ? ["lab", "post", "gate", "city"] : a === "xray" ? ["xray", "records", "doctor"] : ["lab", "post", "records", "doctor"], i = line.indexOf(a), j = line.indexOf(b); return line.slice(i, j).map((s, k) => `${s}-${line[i + k + 1]}`); };
const PEOPLE: { name: string; at: V; turn: number; lamp: number; dress: Dress; arms: [number, number]; out?: number }[] = [
  { name: "lab", at: [-4.95, 0, 1.45], turn: 0.5, lamp: 1, arms: [-0.7, -0.9], dress: { skin: "#e8b48e", coat: "#fffdf8", low: "#2e8577", hat: "lab", glasses: true, buttons: "#2e8577" } },
  { name: "post", at: [-1.35, 0.3, 0.72], turn: 0, lamp: 2, arms: [-0.9, -0.9], dress: { skin: "#b97a52", coat: "#2f6f73", low: INKY(), hair: "#2b1a18", hat: "visor", beard: true, tie: "#e2a63c" } },
  { name: "xray", at: [5.62, 0, 1.45], turn: -0.45, lamp: 3, arms: [-0.3, -0.3], dress: { skin: "#8a5638", coat: "#e98f72", low: "#173f4d", hair: "#1d1212", bun: true, belt: "#173f4d" } },
  { name: "ward", at: [-3.72, UP, 1.7], turn: -0.7, lamp: 4, arms: [-0.5, -0.5], dress: { skin: "#f0c3a0", coat: "#bcd8e8", low: "#fffdf8", hair: "#7a3b1e", bun: true, hat: "nurse", belt: "#a3264f" } },
  { name: "records", at: [1.72, UP + 0.3, 0.74], turn: 0, lamp: 5, arms: [-0.9, -0.9], dress: { skin: "#d9a077", coat: "#7d2743", low: INKY(), hair: "#c9c2bb", glasses: true, buttons: "#e2a63c" } },
  { name: "doctor", at: [5.75, UP + 0.34, 0.74], turn: -0.12, lamp: 6, arms: [0.15, 0.15], out: 0.55, dress: { skin: "#c68a5f", coat: "#fffdf8", low: "#24596b", hair: "#2a1713", scope: true, tie: "#0b6e69" } },
  { name: "gate", at: [9.8, 0.2, 1.12], turn: -0.25, lamp: 7, arms: [-0.5, -0.5], dress: { skin: "#a86d47", coat: "#0b6e69", low: "#0a3f3d", hair: "#1d1212", hat: "cap", buttons: "#e2a63c" } },
];
function INKY() { return "#4a1230"; }
const BELL: Dress = { skin: "#e2a981", coat: WINE, low: "#4a1230", hair: "#3a1d14", hat: "bell", buttons: "#f3c56a", belt: "#e2a63c" };
/** Points in the house that a label can hang on. */
export const ANCHORS: Record<string, V> = { lab: [-7.3, 3.3, 3], post: [-2.3, 3.3, 3], xray: [2.7, 3.3, 3], ward: [-7.3, UP + 3.3, 3], records: [-2.3, UP + 3.3, 3], doctor: [2.7, UP + 3.3, 3], caller: [7.6, UP + 1.75, 3], city: [9.75, 3.75, 1.6] };

export class Scene {
  private gl: WebGL2RenderingContext; private main: Program; private shade: Program; private dolls: Record<string, Doll> = {}; private house: Mesh; private bar: Mesh; private cabin: Mesh; private hands: Mesh[]; private good: Mesh; private bad: Mesh; private phone: Mesh; private cloud: Mesh; private ceiling = 12;
  private sheet: WebGLTexture; private screenTex: WebGLTexture; private paper: CanvasRenderingContext2D; private map: { frame: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }; private sun = new Float32Array(16); private view = new Float32Array(16); private lamps = new Float32Array(9).fill(1);
  private frame = 0; private last = 0; private slow = 0; private sharp = 2; private look = { x: 0, y: 0 }; private near = { x: 0, y: 0 }; private focus = { x: 1.5, y: 5.75, zoom: 1 };
  private play: Play | null = null; private step: Step = "walk"; private walker = { at: START.lab as V, turn: 0.8, carry: true, good: false, sleep: 0, joy: 0, sad: 0, stride: 0 }; private path: { points: V[]; i: number; then: () => void } | null = null; private lift = 0; private barAt = 0; private queue: { at: number; run: () => void }[] = []; private time = 0;
  private pile = { spot: "post" as Spot, n: 0 }; private flying: { points: V[]; born: number; k: number }[] = []; private thrown: { from: V; to: V; born: number; good: boolean; then: () => void } | null = null; private nod: Record<string, { at: number; yes: boolean }> = {}; private shown = false; private wait = 0;
  calm = false; font: string; told: (s: Step) => void = () => {}; place: (at: (name: string) => [number, number]) => void = () => {};

  constructor(private canvas: HTMLCanvasElement, fonts: { sign: string; text: string }) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" }); if (!gl) throw new Error("No WebGL2"); this.gl = gl; this.font = fonts.text;
    this.main = this.program(V_MAIN, F_MAIN); this.shade = this.program(V_SHADE, F_SHADE); this.house = this.mesh(house()); this.bar = this.mesh(bar()); this.cabin = this.mesh(cabin()); this.hands = [this.mesh(hand(true)), this.mesh(hand(false))]; this.good = this.mesh(letter("#fffdf8", "#0b8a72")); this.bad = this.mesh(letter()); this.phone = this.mesh(phone()); this.cloud = this.mesh(cloud());
    for (const p of PEOPLE) { const d = doll(p.dress, p.lamp); this.dolls[p.name] = { body: this.mesh(d.body), arm: this.mesh(d.arm), at: p.at, turn: p.turn, tilt: 0, hop: 0, squash: 1, arms: [...p.arms], out: p.out ?? 0.12, lamp: p.lamp }; }
    const b = doll(BELL, 8); this.dolls.bell = { body: this.mesh(b.body), arm: this.mesh(b.arm), at: START.lab, turn: 0, tilt: 0, hop: 0, squash: 1, arms: [-1.2, -1.2], out: 0, lamp: 8 };
    this.sheet = this.picture(sheet(fonts.sign)); const c = document.createElement("canvas"); c.width = 256; c.height = 169; this.paper = c.getContext("2d")!; this.screenTex = gl.createTexture()!; this.paint();
    const w = 1536, h = 1024, tex = gl.createTexture()!, frame = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); for (const x of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, x, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.map = { frame, tex, w, h }; this.sunlight();
  }
  private program(v: string, f: string): Program {
    const gl = this.gl, id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error"); gl.attachShader(id, s); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Link error");
    const found = new Map<string, WebGLUniformLocation | null>(); return { id, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(id, n)); return found.get(n)!; } };
  }
  private mesh(m: Maker): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.data), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([at, n, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, STRIDE * 4, from); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.index), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, count: m.index.length };
  }
  private picture(c: HTMLCanvasElement) {
    const gl = this.gl, tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const wide = gl.getExtension("EXT_texture_filter_anisotropic"); if (wide) gl.texParameterf(gl.TEXTURE_2D, wide.TEXTURE_MAX_ANISOTROPY_EXT, 4); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); return tex;
  }
  private paint() {
    const p = this.play, on = this.shown && p?.to === "doctor"; screen(this.paper, this.font, on ? p.screen : { kind: "empty", name: p && p.to === "doctor" ? p.screen.name : "Results", value: "", unit: "", high: false }, this.wait);
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.screenTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.paper.canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  }

  /* The story. */
  show(p: Play) {
    this.play = p; this.queue = []; this.path = null; this.thrown = null; this.flying = []; this.nod = {}; this.shown = false; this.barAt = 0; const w = this.walker; w.at = [...START[p.from]]; w.carry = !p.asleep; w.good = false; w.sleep = p.asleep ? 1 : 0; w.joy = 0; w.sad = 0; w.turn = p.from === "xray" ? -0.7 : 0.7; this.lift = 0; this.pile = { spot: p.stop, n: p.asleep ? 14 : Math.min(9, p.behind) }; this.tell("walk");
    const stuck = () => { this.say(p.stop, false); this.after(0.85, () => { if (!w.carry) return; w.carry = false; this.throw([w.at[0] + 0.3, w.at[1] + 0.9, w.at[2] + 0.3], this.top(), false, () => { this.pile.n = Math.min(16, this.pile.n + 1); }); }); this.after(1.0, () => { w.sad = 1; this.tell("stuck"); }); };
    if (p.asleep) this.after(0.6, () => this.tell("stuck")); else this.after(p.from === p.stop ? 0.5 : 0.7, () => this.go(route(p.from, p.stop), stuck)); this.paint(); this.wake(); if (this.calm) this.rush();
  }
  /** The mistake is repaired: the message goes on, and all others follow. */
  fix() {
    const p = this.play, w = this.walker; if (!p || this.step === "fixed" || this.step === "done") return; this.queue = []; this.path = null; this.thrown = null; w.at = [...START[p.stop]]; w.sad = 0; w.sleep = 0; this.tell("fixed"); this.say(p.stop, true); w.joy = 0.6;
    const n = this.pile.n; this.after(0.35, () => { this.pile.n = Math.max(0, this.pile.n - 1); this.throw(this.top(), [w.at[0] + 0.2, w.at[1] + 0.95, w.at[2] + 0.3], true, () => { w.carry = true; w.good = true; }); });
    this.after(1.0, () => { if (p.stop === "gate") this.barAt = 1; const way = route(p.stop, p.to); this.go(way, () => { w.carry = false; const end: V = p.to === "doctor" ? [3.68, UP + 1.65, 0.4] : [9.75, 1.3, 1.6]; this.throw([w.at[0], w.at[1] + 0.95, w.at[2]], end, true, () => { this.shown = true; this.paint(); w.joy = 2.2; this.tell("done"); this.say(p.to === "doctor" ? "doctor" : "gate", true); }); });
      // The rest of the pile flies after it.
      const points: V[] = [TRAY[p.stop], ...way.flatMap((k) => WAY[k].map((q) => [q[0], q[1] + 1.55, q[2]] as V)), p.to === "doctor" ? [3.68, UP + 1.65, 0.4] : [9.75, 1.3, 1.6]]; for (let i = 0; i < Math.min(15, n); i++) this.after(1.5 + i * 0.13, () => { this.pile.n = Math.max(0, this.pile.n - 1); this.flying.push({ points, born: this.time, k: i }); }); });
    this.wake(); if (this.calm) this.rush();
  }
  private tell(s: Step) { this.step = s; this.told(s); }
  private say(who: string, yes: boolean) { this.nod[who] = { at: this.time, yes }; }
  private after(s: number, run: () => void) { this.queue.push({ at: this.time + s, run }); }
  private throw(from: V, to: V, good: boolean, then: () => void) { this.thrown = { from, to, born: this.time, good, then }; }
  private go(way: string[], then: () => void) { const points = way.flatMap((k, i) => (i ? WAY[k].slice(1) : WAY[k])); if (!points.length) { then(); return; } this.path = { points: points.map((p) => [...p] as V), i: 1, then }; }
  private top(): V { const t = TRAY[this.pile.spot], n = this.pile.n; return [t[0] + (n % 2 ? 0.05 : -0.05), t[1] + 0.05 + n * 0.042, t[2]]; }
  /** Without motion, the story jumps to its end. */
  private rush() { for (let i = 0; i < 900 && (this.queue.length || this.path || this.thrown || this.flying.length); i++) this.move(0.05); this.walker.joy = 0; }

  point(x: number, y: number) { const c = this.canvas; this.near = { x: clamp((x / c.clientWidth) * 2 - 1, -1, 1), y: clamp((y / c.clientHeight) * 2 - 1, -1, 1) }; this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
  private tick = (now: number) => {
    this.frame = 0; const gap = now - this.last; this.last = now; if (!this.calm || this.queue.length || this.path) this.move(Math.min(0.05, gap / 1000));
    this.slow = gap > 30 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1); if (this.slow > 16 && this.sharp > 0.8) { this.sharp = Math.max(0.8, Math.min(this.sharp, window.devicePixelRatio || 1) * 0.82); this.slow = 0; }
    this.draw(); if (!this.calm && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };
  private move(dt: number) {
    this.time += dt; const t = this.time, w = this.walker, k = Math.min(1, dt * 5); this.look.x += (this.near.x - this.look.x) * k; this.look.y += (this.near.y - this.look.y) * k;
    const due = this.queue.filter((q) => q.at <= t); this.queue = this.queue.filter((q) => q.at > t); due.forEach((q) => q.run());
    if (this.path) {
      const p = this.path, to = p.points[p.i], d = [to[0] - w.at[0], to[1] - w.at[1], to[2] - w.at[2]], up = Math.abs(d[1]) > 1, l = Math.hypot(...d), s = (up ? 2.7 : 3.5) * dt; if (!up) w.stride += dt * 9; else this.lift = clamp((w.at[1] - 0.07) / UP);
      if (Math.abs(d[0]) + Math.abs(d[2]) > 0.05) { const a = Math.atan2(d[0], d[2] + 0.35 * Math.abs(d[0])); w.turn += (a - w.turn) * Math.min(1, dt * 12); }
      if (l <= s) { w.at = [...to]; if (up) this.lift = to[1] > 1 ? 1 : 0; p.i++; if (p.i >= p.points.length) { this.path = null; p.then(); } } else w.at = [w.at[0] + (d[0] / l) * s, w.at[1] + (d[1] / l) * s, w.at[2] + (d[2] / l) * s];
      // Whoever sits on the way has a quick look and lets him pass.
      if (this.play?.from === "lab" && this.step === "walk" && this.play.stop !== "post" && Math.abs(w.at[0] + 1.98) < 0.1 && w.at[1] < 0.1 && !this.nod.post) this.say("post", true); if (this.step === "fixed" && this.play?.to === "doctor" && Math.abs(w.at[0] - 1.18) < 0.1 && w.at[1] > UP - 0.1 && this.play.stop !== "records" && !this.nod.records) this.say("records", true);
    } else w.turn += ((this.step === "stuck" ? -0.15 : 0.2) - w.turn) * Math.min(1, dt * 4);
    if (this.thrown && t - this.thrown.born >= 0.45) { const x = this.thrown; this.thrown = null; x.then(); }
    this.flying = this.flying.filter((f) => t - f.born < 2.4); w.joy = Math.max(0, w.joy - dt); if (this.step !== "done") this.wait += dt; if (!this.shown && Math.floor(t * 12) !== Math.floor((t - dt) * 12)) this.paint();
    // The room with the problem stays bright, the others step back.
    const spot = { lab: 1, post: 2, xray: 3, records: 5, gate: 7 }[this.play?.stop ?? "post"], dim = this.step === "stuck"; for (let i = 1; i < 8; i++) { const goal = !dim ? 1 : i === spot ? 1.12 : i === 6 ? 0.92 : i === 7 ? 0.94 : 0.66; this.lamps[i] += (goal - this.lamps[i]) * Math.min(1, dt * 3.5); }
    const room = w.at[1] > 1.7 ? (w.at[0] > 2.5 ? 6 : 5) : w.at[0] < -2.5 ? 1 : w.at[0] < 2.5 ? 2 : w.at[0] < 7.5 ? 3 : 7; this.lamps[8] += (this.lamps[room] - this.lamps[8]) * Math.min(1, dt * 9); this.pose();
  }
  private pose() {
    const t = this.time, w = this.walker, b = this.dolls.bell, walking = !!this.path; b.at = [w.at[0], w.at[1] + (walking && !(this.lift > 0 && this.lift < 1) ? Math.abs(Math.sin(w.stride)) * 0.13 : 0) + (w.joy > 0 ? Math.abs(Math.sin(w.joy * 8)) * 0.3 * Math.min(1, w.joy * 2) : 0), w.at[2]]; b.turn = w.turn; b.squash = walking ? 1 - 0.05 * Math.abs(Math.cos(w.stride)) : 1 + 0.008 * Math.sin(t * 2);
    b.tilt = w.sleep ? 0.2 + 0.03 * Math.sin(t * 1.5) : walking ? 0.07 * Math.sin(w.stride) : w.sad ? 0.05 * Math.sin(t * 1.3) : 0; b.arms = w.carry ? [-1.25, -1.25] : w.joy > 0 ? [-2.7, -2.7] : w.sleep ? [0.05, 0.05] : w.sad ? [-0.1 - 1.9 * ease(clamp(Math.sin(t * 0.9) * 3)), 0.05] : [0, 0]; b.out = w.joy > 0 ? 0.3 : 0.1;
    for (const p of PEOPLE) {
      const d = this.dolls[p.name], n = this.nod[p.name], age = n ? t - n.at : 9, busy = age < 1.5; d.turn = p.turn + (n && !n.yes && busy ? 0.55 * Math.sin(age * 11) * (1 - age / 1.5) : 0); d.hop = n?.yes && busy ? Math.abs(Math.sin(age * 7)) * 0.12 * (1 - age / 1.5) : 0; d.squash = 1 + 0.008 * Math.sin(t * 1.8 + p.at[0]); d.arms = [...p.arms]; d.out = p.out ?? 0.12; d.tilt = 0;
      if (p.name === "lab") { d.arms = [-0.8 + 0.12 * Math.sin(t * 2.6), -0.95 + 0.12 * Math.cos(t * 2.1)]; } if (n && busy) d.arms = n.yes ? [-1.5, p.arms[1]] : [-1.7 + 0.2 * Math.sin(age * 11), p.arms[1]];
      if (p.name === "doctor") { if (this.step === "done" && this.play?.to === "doctor") { const j = clamp(1 - age / 1.5); d.hop = Math.abs(Math.sin(age * 7)) * 0.2 * j; d.arms = age < 1.6 ? [-2.6, -2.6] : [-0.5, -0.5]; d.out = age < 1.6 ? 0.3 : 0.12; d.turn = age < 1.6 ? p.turn : -0.75; } else { const look = clamp(Math.sin(t * 0.7) * 4); d.arms = [mix(0.15, -1.35, look), 0.15]; d.out = 0.5; d.tilt = 0.035 * Math.sin(t * 3); d.turn = p.turn - 0.25 * (1 - look); } }
    }
  }
  private sunlight() {
    // Looks at the house from the lamp.
    const z = LIGHT, x = ((v: V) => { const l = Math.hypot(...v); return v.map((c) => c / l) as V; })([z[2], 0, -z[0]]), y: V = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], c: V = [1.3, 4.6, 1.6], w = 11.2, h = 7.9, d = 9, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    this.sun.set([x[0] / w, y[0] / h, -z[0] / d, 0, x[1] / w, y[1] / h, -z[1] / d, 0, x[2] / w, y[2] / h, -z[2] / d, 0, -dot(x, c) / w, -dot(y, c) / h, dot(z, c) / d, 1]);
  }
  private camera() {
    const c = this.canvas, aspect = c.clientWidth / Math.max(1, c.clientHeight), small = c.clientWidth < 620, wide = 21, high = small ? 11.5 : 12.4, half = Math.max(high / 2, wide / 2 / aspect), tall = !small, f = this.focus, w = this.walker, goal = small && this.play ? { x: clamp((w.at[0] + (this.step === "stuck" ? TRAY[this.play.stop][0] : w.at[0])) / 2, -8.6 + 10.5 / 1.8, 11.2 - 10.5 / 1.8), y: clamp(w.at[1] + 1.8, 2.2, 7), zoom: 1.8 } : { x: 1.5, y: tall ? half - 1.08 : 4.62, zoom: 1 }, k = this.calm ? 1 : 0.06; this.ceiling = f.y + half / f.zoom; if (tall) f.y = goal.y;
    f.x += (goal.x - f.x) * k; f.y += (goal.y - f.y) * k; f.zoom += (goal.zoom - f.zoom) * k; const h = half / f.zoom, dist = 27, ex = this.calm ? 0 : this.look.x * 2.6, ey = 1.5 - (this.calm ? 0 : this.look.y * 1.5), nearZ = 18, farZ = 40, n = dist / h, v = this.view;
    // The front of the house stays in place, and the rooms open up as you move, like looking into a real one.
    const cx = f.x + ex, cy = f.y + ey, cz = 3 + dist; v.fill(0); v[0] = n / aspect; v[5] = n; v[8] = -ex / (h * aspect); v[9] = -ey / h; v[10] = -(farZ + nearZ) / (farZ - nearZ); v[11] = -1; v[12] = -cx * v[0] - cz * v[8]; v[13] = -cy * v[5] - cz * v[9]; v[14] = -cz * v[10] - (2 * farZ * nearZ) / (farZ - nearZ); v[15] = cz;
  }
  private project(p: V): [number, number] { const v = this.view, x = v[0] * p[0] + v[8] * p[2] + v[12], y = v[5] * p[1] + v[9] * p[2] + v[13], w = -p[2] + v[15]; return [((x / w) * 0.5 + 0.5) * this.canvas.clientWidth, (0.5 - (y / w) * 0.5) * this.canvas.clientHeight]; }
  private letters(): Letter[] {
    const out: Letter[] = [], t = this.time, tray = TRAY[this.pile.spot]; for (let i = 0; i < this.pile.n; i++) out.push({ at: [tray[0] + (((i * 37) % 11) - 5) * 0.012, tray[1] + 0.045 + i * 0.042, tray[2] + (((i * 23) % 7) - 3) * 0.012], turn: (((i * 53) % 13) - 6) * 0.05, size: 1, good: false });
    if (this.thrown) { const x = this.thrown, k = clamp((t - x.born) / 0.45), e = ease(k); out.push({ at: [mix(x.from[0], x.to[0], e), mix(x.from[1], x.to[1], e) + Math.sin(k * Math.PI) * 0.45, mix(x.from[2], x.to[2], e)], turn: 100 + k * 3, size: x.to[1] > 1.2 && x.good && this.step === "fixed" && this.walker.good ? 1 - 0.6 * k : 1, good: x.good }); }
    for (const f of this.flying) { const k = (t - f.born) / 2.4, n = f.points.length - 1, u = ease(clamp(k)) * n, i = Math.min(n - 1, Math.floor(u)), a = f.points[i], b = f.points[i + 1], q = u - i, wob = Math.sin(t * 7 + f.k * 2) * 0.12; out.push({ at: [mix(a[0], b[0], q) + wob * 0.6, mix(a[1], b[1], q) + wob, mix(a[2], b[2], q)], turn: 100 + Math.sin(t * 5 + f.k) * 0.5, size: k > 0.9 ? Math.max(0.05, (1 - k) * 10) : 1, good: true }); } return out;
  }
  private draw() {
    const { gl, canvas } = this; if (!canvas.clientWidth) return; this.camera(); const ratio = Math.min(this.sharp, window.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const parts = this.parts(), run = (p: Program) => { for (const [m, body] of parts) { gl.uniformMatrix4fv(p.at("uBody"), false, body); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); } };
    gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, this.map.w, this.map.h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.map.frame); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 5); gl.useProgram(this.shade.id); gl.uniformMatrix4fv(this.shade.at("uSun"), false, this.sun); run(this.shade); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const p = this.main; gl.useProgram(p.id); gl.uniformMatrix4fv(p.at("uView"), false, this.view); gl.uniformMatrix4fv(p.at("uSun"), false, this.sun); gl.uniform1fv(p.at("uLamps"), this.lamps); gl.uniform3f(p.at("uLight"), ...LIGHT);
    [this.sheet, this.screenTex, this.map.tex].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }); gl.uniform1i(p.at("uSheet"), 0); gl.uniform1i(p.at("uScreen"), 1); gl.uniform1i(p.at("uShade"), 2); run(p); this.sky(p); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
    const tray = TRAY[this.pile.spot]; this.place((name) => this.project(name === "tray" ? [tray[0], tray[1] + 0.25 + this.pile.n * 0.042, tray[2]] : name === "runner" ? [this.walker.at[0], this.walker.at[1] + 1.7, this.walker.at[2]] : (ANCHORS[name] ?? ANCHORS.lab)));
  }
  private sky(p: Program) { if (this.canvas.clientWidth < 620) return; const gl = this.gl; gl.bindVertexArray(this.cloud.vao); const high = this.ceiling - 9.6; [[-6.2, 0.3, 0.4, 0.95], [-2.5, 0.68, -0.4, 0.72], [3.3, 0.5, 0.2, 0.88], [8.9, 0.16, 0.6, 1.1]].forEach(([x, k, z, s], i) => { const y = 9.6 + Math.max(0.6, high) * k, a = this.calm ? 0 : Math.sin(this.time * 0.55 + i * 1.9) * 0.024; gl.uniformMatrix4fv(p.at("uBody"), false, times(times(move(x, y + 9, z), spin(2, a)), times(move(0, -9, 0), scale(s, s)))); gl.drawElements(gl.TRIANGLES, this.cloud.count, gl.UNSIGNED_INT, 0); }); }
  private parts(): [Mesh, Float32Array][] {
    const out: [Mesh, Float32Array][] = [[this.house, move(0, 0, 0)]], t = this.time, y = UP + 3.2 + 0.22; out.push([this.cabin, move(LIFT.x, this.lift * UP, LIFT.z)]);
    out.push([this.bar, times(move(8.42, 0.95, 2.75), spin(2, this.barNow()))]); out.push([this.hands[0], times(move(0, y + 1.62, 2.83), spin(2, -this.wait * 0.9))], [this.hands[1], times(move(0, y + 1.62, 2.81), spin(2, -1.2 - this.wait * 0.075))]);
    const ring = this.step === "stuck" && this.play?.to === "doctor" && Math.sin(t * 1.9) > 0.2; out.push([this.phone, times(move(4.92, UP + 0.98, 1.45), spin(2, ring ? 0.12 * Math.sin(t * 46) : 0))]);
    for (const d of Object.values(this.dolls)) { const m = times(times(move(d.at[0], d.at[1] + d.hop, d.at[2]), times(spin(1, d.turn), spin(2, d.tilt))), scale(2 - d.squash, d.squash)); out.push([d.body, m]); d.arms.forEach((a, i) => { const s = i ? 1 : -1; out.push([d.arm, times(times(m, move(s * 0.325, 0.84, 0.02)), times(spin(2, s * (0.14 + d.out)), spin(0, a)))]); }); if (d === this.dolls.bell && this.walker.carry) out.push([this.walker.good ? this.good : this.bad, times(m, move(0, 0.92, 0.52))]); }
    for (const l of this.letters()) out.push([l.good ? this.good : this.bad, times(times(move(...l.at), l.turn > 50 ? spin(2, l.turn - 100) : times(spin(1, l.turn), spin(0, -Math.PI / 2))), scale(l.size, l.size))]); return out;
  }
  private open = 0; private barNow() { this.open += ((this.barAt ? 1.25 : 0) - this.open) * (this.calm ? 1 : 0.09); return this.open; }
}
const move = (x: number, y: number, z: number) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), scale = (a: number, b: number) => new Float32Array([a, 0, 0, 0, 0, b, 0, 0, 0, 0, a, 0, 0, 0, 0, 1]);
const spin = (axis: 0 | 1 | 2, a: number) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array(axis === 0 ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 1 ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
