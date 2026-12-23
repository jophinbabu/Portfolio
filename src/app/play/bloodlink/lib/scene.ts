import type { Part } from "./rules";

/**
 * One continuous shot. The same cells run through the tube, fill the bag, settle into layers, move into three bags
 * and end up under the microscope. Every cell just follows its own target, so nothing ever cuts.
 */
type Stage = "empty" | "fill" | "bag" | "split" | "scope" | "trace";
type Box = { x: number; y: number; w: number; h: number };
type Cell = { kind: Part; u: number; v: number; order: number; born: number; x: number; y: number; vx: number; vy: number; r: number; turn: number; spin: number; pull: number; wait: number };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; turn: number; spin: number; heart: number; delay: number };

const INK = "#0b2f5c", RED = "#b8142b", DEEP = "#7f0b1d", GOLD = "#f2c14a", CREAM = "#fbe6bd";
const TINT: Record<Part, string> = { red: RED, platelets: "#f3c98b", plasma: GOLD };
const ORDER: Part[] = ["red", "platelets", "plasma"];
const SHARE = { red: 0.46, platelets: 0.06, plasma: 0.48 }; // heights of the layers after the spin
const FILL_MS = 4200, SPIN_MS = 3000, SPLIT_MS = 2900;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const blend = (a: string, b: string, t: number) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], t))).join(",")})`; };
function dice(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** A red cell seen from the front, with its hollow in the middle. */
function disc(rim: string, body: string, hollow: string) {
  const c = document.createElement("canvas"); c.width = c.height = 96;
  const x = c.getContext("2d")!, g = x.createRadialGradient(48, 48, 4, 48, 48, 46);
  g.addColorStop(0, hollow); g.addColorStop(0.38, hollow); g.addColorStop(0.66, body); g.addColorStop(0.9, rim); g.addColorStop(1, rim);
  x.fillStyle = g; x.beginPath(); x.arc(48, 48, 45, 0, 7); x.fill();
  x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 4; x.beginPath(); x.arc(48, 48, 36, 3.6, 4.9); x.stroke();
  return c;
}

export class Scene {
  calm = false;
  onFilled = () => {};
  onSpun = () => {};
  onSplit = () => {};
  onSpin = (_part: number) => { void _part; };
  private ctx: CanvasRenderingContext2D;
  private cells: Cell[] = [];
  private drops: Drop[] = [];
  private stage: Stage = "empty";
  private frame = 0; private last = 0; private time = 0; private began = 0;
  private w = 1; private h = 1; private q = 1; private cx = 0; private cy = 0;
  private apart = 0; private spinning = false; private speed = 0; private angle = 0; private drain = 0;
  private group = ""; private picked: Part | null = null; private gone = new Set<Part>(); private leave: Record<Part, number> = { red: 0, platelets: 0, plasma: 0 };
  private locked = true; private bad = false; private tag = 0; private lens = 0; private result: "none" | "clump" | "fine" = "none"; private judged = 0;
  private boxes: Record<Part, Box> = { red: { x: 0, y: 0, w: 34, h: 48 }, platelets: { x: 0, y: 0, w: 34, h: 48 }, plasma: { x: 0, y: 0, w: 34, h: 48 } };
  private near = disc(DEEP, "#d21f38", "#e8596a"); private far = disc("#8c0f22", "#b31a2f", "#c43c4d");

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No canvas");
    this.ctx = ctx; this.resize(); this.reset("");
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); this.w = this.canvas.clientWidth || 1; this.h = this.canvas.clientHeight || 1;
    this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.q = Math.min(this.w / 128, this.h / 92); this.cx = this.w / 2; this.cy = this.h / 2; this.wake();
  }
  reset(group: string) {
    const roll = dice(11), many = this.w < 560 ? 760 : 1250;
    this.group = group; this.names = null; this.stage = "empty"; this.apart = 0; this.drain = 0; this.speed = 0; this.spinning = false; this.picked = null; this.gone.clear(); this.leave = { red: 0, platelets: 0, plasma: 0 };
    this.locked = true; this.bad = false; this.tag = 0; this.lens = 0; this.result = "none"; this.drops = [];
    this.cells = Array.from({ length: many }, (_, i) => {
      const k = roll(), kind: Part = k < 0.74 ? "red" : k < 0.86 ? "platelets" : "plasma";
      return { kind, u: roll(), v: roll(), order: i / many, born: 0, x: 0, y: 0, vx: 0, vy: 0, r: kind === "red" ? 0.75 + roll() * 0.55 : kind === "platelets" ? 0.3 + roll() * 0.2 : 0.5 + roll() * 0.6, turn: roll() * 6.3, spin: roll() - 0.5, pull: 5 + roll() * 7, wait: roll() };
    }).sort((a, b) => a.v - b.v).map((c, i, all) => ({ ...c, order: i / all.length }));
    for (const p of ORDER) Object.assign(this.boxes[p], this.place(p));
    this.wake();
  }
  fill(group: string) { this.reset(group); this.stage = "fill"; this.began = this.time; if (this.calm) { this.began = -1e6; this.settle(); } this.wake(); }
  spin(on: boolean) { if (this.stage !== "bag") return; this.spinning = on; if (on && this.calm) { this.spinning = false; this.apart = 1; this.settle(); this.onSpin(1); this.onSpun(); } this.wake(); }
  split() { this.stage = "split"; this.began = this.time; this.spinning = false; if (this.calm) { this.began = -1e6; this.settle(); } this.wake(); }
  tests(state: "wait" | "clear" | "bad") { this.locked = state !== "clear"; this.bad = state === "bad"; this.wake(); }
  pick(part: Part | null) { this.picked = part; this.result = "none"; this.drops = []; if (this.calm) this.settle(); this.wake(); }
  /** Puts cells under the microscope. They clump, or they stay apart. */
  look(clumps: boolean) {
    const roll = dice(Math.floor(this.time) + 3), box = this.picked ? this.boxes[this.picked] : null, n = this.w < 560 ? 120 : 190;
    this.result = "none"; this.judged = this.calm ? -1 : this.time + 750; const verdict = clumps ? "clump" : "fine";
    this.drops = Array.from({ length: n }, (_, i) => {
      const red = this.picked === "red", a = roll() * 6.3, d = Math.sqrt(roll()) * 32;
      return { x: this.calm ? Math.cos(a) * d : red && box ? box.x + (roll() - 0.5) * 6 : 70, y: this.calm ? 9 + Math.sin(a) * d : red && box ? box.y : (roll() - 0.5) * 40, vx: Math.cos(a) * d, vy: 9 + Math.sin(a) * d, r: 1.9 + roll() * 0.7, turn: roll() * 6.3, spin: roll() - 0.5, heart: i % 7, delay: this.calm ? 0 : roll() * 420 };
    });
    this.next = verdict; this.asked = this.time; if (this.calm) { for (let i = 0; i < 240; i++) this.swim(1 / 60); } this.wake();
  }
  private names: Record<Part, string> | null = null;
  private next: "clump" | "fine" = "fine"; private asked = 0;
  issue(part: Part) { this.gone.add(part); this.wake(); }
  trace(names: Record<Part, string>) { this.names = names; this.stage = "trace"; this.picked = null; this.drops = []; if (this.calm) this.settle(); this.wake(); }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.frame); this.frame = -1; }

  private settle() { for (let i = 0; i < 160; i++) this.move(1 / 30); }
  private tick = (now: number) => {
    this.frame = 0; const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.time += dt * 1000;
    this.move(dt); this.draw();
    const rest = this.calm || this.stage === "empty";
    if (!rest && this.frame === 0) this.frame = requestAnimationFrame(this.tick);
    else if (this.calm && this.time < 4000) this.frame = requestAnimationFrame(this.tick);
  };

  /** Where a bag hangs, in units around the middle of the picture. */
  private place(p: Part): Box {
    const i = ORDER.indexOf(p);
    if (this.stage === "scope" || this.stage === "trace") {
      if (this.stage === "trace") return { x: (i - 1) * 40, y: 0, w: 31, h: 45 };
      if (this.picked) return { x: (i - 1) * 21, y: -34, w: 12.5, h: 18 };
      return { x: (i - 1) * 40, y: 3, w: 31, h: 45 };
    }
    if (this.stage === "split") return { x: (i - 1) * 40, y: 3, w: 31, h: 45 };
    return { x: 0, y: 5, w: 40, h: 58 };
  }
  private level() { return this.stage === "empty" ? 0 : this.stage === "fill" ? clamp((this.time - this.began - 500) / FILL_MS) : 1; }

  private move(dt: number) {
    const since = this.time - this.began;
    if (this.stage === "fill" && since > FILL_MS + 900) { this.stage = "bag"; this.onFilled(); }
    if (this.stage === "bag") {
      this.speed += ((this.spinning ? 1 : 0) - this.speed) * Math.min(1, dt * (this.spinning ? 2.2 : 1.6)); this.angle += this.speed * dt * 9;
      if (this.apart < 1) { const was = this.apart; this.apart = clamp(this.apart + (this.speed > 0.12 ? this.speed * dt * 1000 / SPIN_MS : 0)); if (this.apart !== was) this.onSpin(this.apart); if (this.apart >= 1) { this.spinning = false; this.onSpun(); } }
    } else this.speed *= 1 - Math.min(1, dt * 3);
    if (this.stage === "split") { this.drain = clamp((since - 700) / SPLIT_MS); if (since > SPLIT_MS + 1100) { this.stage = "scope"; this.onSplit(); } }
    const soft = this.calm ? 1 : Math.min(1, dt * 5);
    for (const p of ORDER) { const b = this.boxes[p], t = this.place(p); b.x += (t.x - b.x) * soft; b.y += (t.y - b.y) * soft; b.w += (t.w - b.w) * soft; b.h += (t.h - b.h) * soft; this.leave[p] += ((this.gone.has(p) && this.stage !== "trace" ? 1 : 0) - this.leave[p]) * Math.min(1, this.calm ? 1 : dt * 2.4); }
    this.tag += ((this.drain >= 1 ? 1 : 0) - this.tag) * soft; this.lens += ((this.stage === "scope" && this.picked ? 1 : 0) - this.lens) * soft;
    this.flow(dt, since); this.swim(dt);
  }

  private home(c: Cell): Box & { low: number; high: number } {
    const a = ease(clamp(this.apart * 1.5 - c.wait * 0.5)), at = c.kind === "red" ? 0 : c.kind === "platelets" ? SHARE.red : SHARE.red + SHARE.platelets;
    const own = this.drain > c.wait * 0.8 || c.kind === "red", b = this.boxes[own || this.drain >= 1 ? c.kind : "red"];
    if (this.drain > 0 && own) return { ...b, low: c.kind === "red" ? 0 : 0, high: this.amount(c.kind) };
    return { ...b, low: mix(0, at, a), high: mix(this.level(), at + SHARE[c.kind], a) };
  }
  /** How full the bag of one part is. */
  private amount(p: Part) { const full = p === "red" ? 0.8 : p === "platelets" ? 0.3 : 0.74, t = ease(this.drain); return p === "red" ? mix(SHARE.red, full, t) : full * t; }

  private flow(dt: number, since: number) {
    const shake = this.speed * 0.5;
    for (const c of this.cells) {
      if (this.stage === "empty") return;
      const start = c.order * FILL_MS * 0.96;
      if (this.stage === "fill" && since < start) { c.born = 0; continue; }
      if (c.born === 0) { [c.x, c.y] = this.tube(0); c.born = 0.0001; }
      if (c.born < 1 && this.stage === "fill") { c.born = Math.min(1, c.born + dt * 1.9); [c.x, c.y] = this.tube(c.born); c.x += (c.u - 0.5) * 0.9; continue; }
      c.born = 1;
      const b = this.home(c), inner = b.w * 0.84, tall = b.h * 0.84;
      const wob = Math.sin(this.time / 900 + c.turn * 3) * 0.5, tx = b.x + (c.u - 0.5) * inner + wob + (c.wait - 0.5) * shake, ty = b.y + tall / 2 - mix(b.low, b.high, c.v) * tall + Math.cos(this.time / 1100 + c.turn * 5) * 0.35;
      const k = this.calm ? 60 : c.pull * (this.stage === "split" ? 0.45 : this.apart > 0 && this.apart < 1 ? 0.8 : 0.6), d = Math.exp(-dt * k);
      c.x = tx + (c.x - tx) * d; c.y = ty + (c.y - ty) * d; c.turn += c.spin * dt;
    }
  }
  /** The tube from the arm of the donor to the top of the bag. */
  private tube(t: number): [number, number] {
    const b = this.boxes.red, x0 = -this.cx / this.q - 4, y0 = 34, x3 = b.x - 4, y3 = b.y - b.h * 0.5, x1 = x0 + 24, y1 = 44, x2 = b.x - 22, y2 = y3 - 22, m = 1 - t;
    return [m * m * m * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * x3, m * m * m * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * y3];
  }

  private swim(dt: number) {
    if (!this.drops.length) return;
    if (this.result === "none" && this.time > this.judged) this.result = this.next;
    const clump = this.result === "clump", R = 32.5, t = this.time / 1000, d = this.drops;
    for (const p of d) {
      if (this.time - this.asked < p.delay) continue;
      let tx = p.vx, ty = p.vy, k = 2.6;
      if (clump) { const a = p.heart * 1.047 + 0.5, far = p.heart ? 21 + (p.heart % 2) * 3 : 0; tx = Math.cos(a) * far; ty = 9 + Math.sin(a) * far; k = 1.9; }
      else { tx += Math.sin(t * 0.7 + p.turn) * 2.6; ty += Math.cos(t * 0.6 + p.turn * 1.7) * 2.6; }
      const e = Math.exp(-dt * k); p.x = tx + (p.x - tx) * e; p.y = ty + (p.y - ty) * e; p.turn += p.spin * dt * (clump ? 0.15 : 0.9);
    }
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
      const a = d[i], b = d[j], dx = b.x - a.x, dy = b.y - a.y, need = (a.r + b.r) * (clump ? 0.6 : 1.02), s = dx * dx + dy * dy;
      if (s < need * need && s > 1e-6) { const l = Math.sqrt(s), f = ((need - l) / l) * 0.5; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; }
    }
    if (this.time - this.asked > 900 || this.calm) for (const p of d) { const x = p.x, y = p.y - 9, l = Math.hypot(x, y); if (l > R - p.r) { p.x = (x / l) * (R - p.r); p.y = 9 + (y / l) * (R - p.r); } }
  }

  private draw() {
    const c = this.ctx; c.clearRect(0, 0, this.w, this.h); c.save(); c.translate(this.cx, this.cy); c.scale(this.q, this.q);
    const wide = this.cx / this.q;
    // Inside the centrifuge the room turns around the bag.
    if (this.speed > 0.02) {
      c.lineCap = "round";
      for (let i = 0; i < 26; i++) { const a = (i * 2.399 + this.angle) % 6.283, front = Math.cos(a), y = ((i * 37) % 86) - 43, x = Math.sin(a) * wide * 1.1, len = 5 + this.speed * 26 * Math.abs(front); c.globalAlpha = clamp(this.speed * (0.16 + 0.22 * (front + 1) / 2)); c.strokeStyle = INK; c.lineWidth = 0.35 + (front + 1) * 0.35; c.beginPath(); c.moveTo(x - len, y); c.lineTo(x + len, y); c.stroke(); }
      c.globalAlpha = 1;
    }
    const jx = this.speed * Math.sin(this.time / 21) * 0.35; c.translate(jx, 0);
    if (this.stage === "fill" || this.stage === "empty") { c.lineWidth = 2.3; c.strokeStyle = "#ffffff"; this.path(); c.stroke(); c.lineWidth = 2.9; c.globalCompositeOperation = "destination-over"; c.strokeStyle = "#9db7d3"; this.path(); c.stroke(); c.globalCompositeOperation = "source-over"; if (this.stage === "fill") { c.lineWidth = 1.5; c.strokeStyle = RED; this.path(clamp((this.time - this.began) / 500)); c.stroke(); } }
    const three = this.drain > 0 || this.stage === "split" || this.stage === "scope" || this.stage === "trace";
    if (this.stage === "split" && this.drain < 1) for (const p of ["platelets", "plasma"] as Part[]) { const a = this.boxes.red, b = this.boxes[p], up = p === "plasma" ? 11 : 6, run = () => { c.beginPath(); c.moveTo(a.x + 3, a.y - a.h / 2); c.bezierCurveTo(a.x + 5, a.y - a.h / 2 - up, b.x - 5, b.y - b.h / 2 - up, b.x, b.y - b.h / 2); }; run(); c.lineWidth = 2; c.strokeStyle = "#9db7d3"; c.stroke(); run(); c.lineWidth = 1.2; c.strokeStyle = this.drain > 0 ? TINT[p] : "#fff"; c.stroke(); }
    for (const p of three ? [...ORDER].reverse() : (["red"] as Part[])) this.bag(p, three);
    if (this.stage === "fill") for (const x of this.cells) if (x.born > 0 && x.born < 1) this.cell(x);
    if (this.lens > 0.01) this.glass();
    c.restore();
  }
  private path(to = 1) { const c = this.ctx; c.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = this.tube((i / 24) * to); if (i) c.lineTo(x, y); else c.moveTo(x, y); } }
  private cell(p: Cell) {
    const c = this.ctx;
    if (p.kind === "red") { const s = p.r * 2, flat = 0.55 + 0.45 * Math.abs(Math.cos(p.turn)); c.save(); c.translate(p.x, p.y); c.rotate(p.turn); c.drawImage(p.r > 1 ? this.near : this.far, -s / 2, (-s * flat) / 2, s, s * flat); c.restore(); }
    else { c.fillStyle = p.kind === "plasma" ? "rgba(255,244,196,.55)" : "#fff6e2"; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
  }
  private outline(b: Box, grow = 0) {
    const c = this.ctx, w = b.w + grow, h = b.h + grow, x = b.x - w / 2, y = b.y - h / 2, r = b.w * 0.17;
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.quadraticCurveTo(x + w * 1.015, b.y, x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.quadraticCurveTo(x - w * 0.015, b.y, x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  private bag(p: Part, three: boolean) {
    const c = this.ctx, b = this.boxes[p], away = ease(this.leave[p]); if (away > 0.99) return;
    c.save(); c.translate(away * 90, -away * 8); c.globalAlpha = (1 - away) * (this.lens > 0.5 && this.picked !== p ? 0.55 : 1);
    const born = p === "red" ? 1 : this.stage === "split" ? clamp((this.time - this.began) / 500) : 1; c.globalAlpha *= born;
    const k = b.w / 40;
    // ports
    c.fillStyle = "#c9d9ea"; for (const s of [-0.16, 0, 0.16]) c.fillRect(b.x + s * b.w - 1.1 * k, b.y - b.h / 2 - 4 * k, 2.2 * k, 5 * k);
    this.outline(b); c.fillStyle = "rgba(255,255,255,.88)"; c.fill();
    c.save(); this.outline(b, -b.w * 0.09); c.clip();
    const tall = b.h * 0.84, foot = b.y + tall / 2 + b.h * 0.08, y = (v: number) => b.y + tall / 2 - v * tall, x = b.x - b.w / 2;
    const wave = (v: number, colour: string, low: number) => { if (v <= low) return; const top = y(v), a = (this.stage === "fill" ? 0.8 : 0.35 + this.speed) * k; c.fillStyle = colour; c.beginPath(); c.moveTo(x, foot + 4); c.lineTo(x, top); for (let i = 0; i <= 12; i++) c.lineTo(x + (i / 12) * b.w, top + Math.sin(this.time / 380 + i * 0.9) * a); c.lineTo(x + b.w, foot + 4); c.closePath(); c.fill(); };
    if (this.stage !== "empty") {
      if (p === "red") {
        const s = ease(this.apart), left = 1 - ease(this.drain), r = this.drain > 0 ? this.amount("red") : SHARE.red;
        if (this.drain >= 1) wave(r, RED, 0);
        else { wave(this.drain > 0 ? r + (SHARE.platelets + SHARE.plasma) * left : this.level(), blend(RED, GOLD, s), 0); if (s > 0) { wave(r + SHARE.platelets * left, blend(RED, CREAM, s), 0); wave(mix(this.level(), r, s), RED, 0); } }
      } else wave(this.amount(p), TINT[p], 0);
      const small = b.w < 20; let i = 0;
      for (const q of this.cells) { if (q.born < 1) continue; if (small && i++ % 3) continue; const inMine = !three || (q.kind === p) || (p === "red" && this.drain < 1); if (inMine) { if (small) { const r = q.r; q.r = r * 0.6; this.cell(q); q.r = r; } else this.cell(q); } }
    }
    if (this.bad) { c.fillStyle = "rgba(75,86,102,.72)"; c.fillRect(x, b.y - b.h / 2, b.w, b.h); }
    c.restore();
    // shine and edge
    c.lineWidth = 0.7 * Math.max(0.6, k); c.strokeStyle = this.picked === p && this.lens > 0.3 ? INK : "#86a5c6"; if (this.picked === p && this.lens > 0.3) c.lineWidth = 1.1; this.outline(b); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 1.3 * k; c.lineCap = "round"; c.beginPath(); c.moveTo(x + 5 * k, b.y - b.h * 0.33); c.lineTo(x + 5 * k, b.y + b.h * 0.1); c.stroke();
    // label
    if (this.group && this.stage !== "fill" && this.stage !== "empty") {
      const lw = b.w * 0.56, lh = b.h * 0.27, ly = b.y - b.h * 0.05; c.fillStyle = "#fff"; c.beginPath(); c.roundRect(b.x - lw / 2, ly - lh / 2, lw, lh, 1.2 * k); c.fill();
      c.fillStyle = this.bad ? "#4b5666" : INK; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 ${10.5 * k}px "Schibsted Grotesk Variable", system-ui, sans-serif`; c.fillText(this.group, b.x, ly + (this.tag > 0.5 && b.w > 20 ? -1.8 * k : 0.3 * k));
      if (this.tag > 0.5 && b.w > 20) { c.font = `650 ${3.7 * k}px "Schibsted Grotesk Variable", system-ui, sans-serif`; c.fillText(this.bad ? "Do not use" : this.locked ? "Locked" : p === "red" ? "Red cells" : p === "platelets" ? "Platelets" : "Plasma", b.x, ly + 4.6 * k); }
    }
    if (this.stage === "trace" && this.names && b.w > 28) { c.textAlign = "center"; c.fillStyle = INK; c.font = `600 3.3px "Schibsted Grotesk Variable", system-ui, sans-serif`; const [where, bed] = this.names[p].split(", "); c.fillText(where, b.x, b.y + b.h / 2 + 5); if (bed) c.fillText(bed, b.x, b.y + b.h / 2 + 9.4); }
    c.restore();
  }
  private glass() {
    const c = this.ctx, a = this.lens, R = 34 * (0.7 + 0.3 * a), y = 9, done = this.result !== "none", bad = this.result === "clump";
    c.save(); c.globalAlpha = a; c.beginPath(); c.arc(0, y, R, 0, 7); c.fillStyle = "#fff"; c.fill();
    c.save(); c.clip(); const g = c.createRadialGradient(0, y, 4, 0, y, R); g.addColorStop(0, "#fff8e4"); g.addColorStop(1, "#f6dfa6"); c.fillStyle = this.drops.length ? g : "#f4f8fc"; c.fillRect(-R, y - R, R * 2, R * 2); c.restore();
    c.lineWidth = 2.2; c.strokeStyle = done ? (bad ? "#c4142b" : "#12805c") : INK; c.beginPath(); c.arc(0, y, R, 0, 7); c.stroke();
    for (const p of this.drops) { if (this.time - this.asked < p.delay) continue; const s = p.r * 2, flat = 0.72 + 0.28 * Math.abs(Math.cos(p.turn)); c.save(); c.translate(p.x, p.y); c.rotate(p.turn); c.drawImage(this.near, -p.r, -p.r * flat, s, s * flat); c.restore(); }
    c.restore();
  }
}
