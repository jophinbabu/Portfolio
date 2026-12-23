import { fieldOf, JOB_NAMES, type Town } from "./town";

/** The people: their outlines for the shadows, and small bodies for the ones you can see from close by. */
export type V = [number, number, number];
export const LOOKS = ["kandura", "abaya", "shirt", "dress", "worker", "child"] as const;
/** Which clothes someone wears follows from what is known about them. */
export function lookOf(town: Town, i: number): number {
  const age = town.age[i], field = fieldOf(town.job[i]), odd = (i * 7919) % 10;
  if (age < 13) return 5;
  if (field === 3 || JOB_NAMES[town.job[i]] === "crane operator" || JOB_NAMES[town.job[i]] === "delivery rider") return 4;
  return town.sex[i] ? (odd < 5 ? 1 : 3) : odd < 5 ? 0 : 2;
}
export const tallOf = (town: Town, i: number) => { const age = town.age[i], grown = town.sex[i] ? 1.62 : 1.76; return (age < 18 ? 0.62 + (grown - 0.62) * (age / 18) ** 0.8 : age > 74 ? grown * 0.95 : grown) * (0.95 + ((i * 31) % 11) / 100); };

/* Outlines. Each is drawn into one cell of a picture, feet at the bottom, standing in the first row and sitting in the second. */
export const CELL = { w: 192, h: 384 };
type Draw = (c: CanvasRenderingContext2D) => void;
const head = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx * 1.18) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
const shape = (c: CanvasRenderingContext2D, p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); c.closePath(); c.fill(); };
const limb = (c: CanvasRenderingContext2D, w: number, p: number[]) => { c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
// Cells are 192 wide and 384 high. The top of the head is near 12, the feet are at 380.
const STAND: Draw[] = [
  (c) => { head(c, 96, 42, 22); shape(c, [70, 40, 72, 10, 96, 8, 120, 10, 122, 40, 128, 78, 134, 92, 96, 104, 58, 92, 64, 78, 70, 40]); shape(c, [62, 88, 96, 74, 130, 88, 140, 160, 142, 250, 146, 330, 150, 380, 96, 384, 42, 380, 46, 330, 50, 250, 52, 160, 62, 88]); limb(c, 22, [132, 104, 150, 170, 146, 226]); limb(c, 22, [60, 104, 42, 170, 46, 226]); },
  // One hand on the hip and one arm away from the body: the two gaps of light make the long shadow readable as a person.
  (c) => { head(c, 96, 40, 25, 30); shape(c, [80, 56, 82, 82, 60, 94, 96, 116, 132, 94, 110, 82, 112, 56]); shape(c, [60, 94, 96, 84, 132, 94, 126, 150, 122, 180, 140, 270, 158, 380, 96, 384, 34, 380, 52, 270, 70, 180, 66, 150, 60, 94]); limb(c, 17, [130, 102, 172, 150, 128, 188]); limb(c, 17, [62, 102, 34, 160, 26, 218]); },
  (c) => { head(c, 96, 40, 21); c.fillRect(86, 56, 20, 22); shape(c, [60, 84, 96, 66, 132, 84, 136, 140, 128, 206, 96, 214, 64, 206, 56, 140, 60, 84]); limb(c, 30, [80, 206, 76, 290, 72, 364]); limb(c, 30, [112, 206, 118, 290, 124, 364]); limb(c, 20, [130, 96, 148, 158, 140, 214]); limb(c, 20, [62, 96, 44, 158, 62, 196]); limb(c, 14, [66, 372, 84, 372]); limb(c, 14, [116, 372, 136, 372]); },
  (c) => { head(c, 96, 42, 21); shape(c, [72, 42, 70, 12, 96, 12, 122, 12, 120, 42, 130, 74, 122, 92, 96, 84, 70, 92, 62, 74, 72, 42]); shape(c, [66, 88, 96, 74, 126, 88, 124, 140, 118, 170, 140, 230, 150, 296, 96, 306, 42, 296, 52, 230, 74, 170, 68, 140, 66, 88]); limb(c, 18, [82, 296, 80, 370]); limb(c, 18, [110, 296, 114, 370]); limb(c, 16, [124, 98, 144, 150, 134, 206]); limb(c, 16, [68, 98, 48, 150, 58, 206]); },
  (c) => { head(c, 96, 48, 21); shape(c, [64, 40, 66, 8, 96, 8, 126, 8, 128, 40, 96, 34, 64, 40]); c.fillRect(56, 36, 80, 9); shape(c, [56, 92, 96, 70, 136, 92, 140, 150, 132, 214, 96, 220, 60, 214, 52, 150, 56, 92]); limb(c, 32, [78, 212, 74, 292, 70, 364]); limb(c, 32, [114, 212, 120, 292, 126, 364]); limb(c, 22, [134, 102, 156, 150, 168, 118]); limb(c, 7, [168, 60, 168, 380]); limb(c, 22, [58, 102, 38, 164, 44, 220]); },
  (c) => { head(c, 96, 62, 36, 40); shape(c, [58, 116, 96, 92, 134, 116, 144, 180, 142, 256, 96, 266, 50, 256, 48, 180, 58, 116]); limb(c, 32, [80, 250, 78, 362]); limb(c, 32, [112, 250, 116, 362]); limb(c, 22, [134, 128, 162, 170, 172, 120]); limb(c, 22, [58, 128, 34, 180, 32, 230]); },
];
const SIT: Draw = (c) => { head(c, 96, 180, 25, 29); c.fillRect(82, 196, 28, 30); shape(c, [54, 250, 60, 214, 96, 212, 132, 214, 138, 250, 146, 316, 176, 346, 190, 372, 178, 384, 96, 388, 14, 384, 2, 372, 16, 346, 46, 316, 54, 250]); };
export function outlines(): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = CELL.w * LOOKS.length; canvas.height = CELL.h * 2;
  const c = canvas.getContext("2d")!; c.fillStyle = "#000"; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = c.strokeStyle = "#fff";
  LOOKS.forEach((_, i) => { for (const [row, draw] of [[0, STAND[i]], [1, SIT]] as const) { c.save(); c.beginPath(); c.rect(i * CELL.w, row * CELL.h, CELL.w, CELL.h); c.clip(); c.translate(i * CELL.w, row * CELL.h); draw(c); c.restore(); } });
  return canvas;
}

/* Bodies. Height 1, feet at 0. The fourth number of a corner says which colour it takes: 0 clothes, 1 second colour, 2 skin, 3 dark. */
export type Body = { pos: number[]; normal: number[]; tone: number[] };
const body = (): Body => ({ pos: [], normal: [], tone: [] });
function turn(b: Body, profile: [r: number, y: number, tone: number][], n: number, at: V = [0, 0, 0], lean: V = [0, 1, 0], flat = 1) {
  const p = (i: number, k: number): V => { const a = (k / n) * Math.PI * 2, [r, y] = profile[i]; return [at[0] + lean[0] * y + Math.cos(a) * r, at[1] + lean[1] * y, at[2] + lean[2] * y + Math.sin(a) * r * flat]; };
  const nor = (i: number, k: number): V => { const a = (k / n) * Math.PI * 2, u = profile[Math.max(0, i - 1)], v = profile[Math.min(profile.length - 1, i + 1)], dr = v[0] - u[0], dy = v[1] - u[1] || 1e-3, l = Math.hypot(dr, dy); return [(Math.cos(a) * dy) / l, -dr / l, (Math.sin(a) * dy) / l]; };
  for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < n; k++) for (const [a, c] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) { b.pos.push(...p(a, c)); b.normal.push(...nor(a, c)); b.tone.push(profile[i][2]); }
}
const ballAt = (b: Body, at: V, r: number, tone: number, n = 12, tall = 1.15) => turn(b, Array.from({ length: 7 }, (_, i): [number, number, number] => { const a = (i / 6) * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r * tall, tone]; }), n, at);
/** The far body: about 35 triangles. */
export function peg(): Body { const b = body(); turn(b, [[0.15, 0, 0], [0.14, 0.79, 0], [0.05, 0.87, 0]], 5, [0, 0, 0], [0, 1, 0], 0.75); turn(b, [[0.075, 0.85, 1], [0.088, 0.93, 1], [0, 1.01, 1]], 5); return b; }
/** The near bodies, one for each look. They face the sun. */
export function near(): Body[] {
  const arm = (b: Body, side: number, tone: number, r = 0.034, hand = 2) => { turn(b, [[0, 0, tone], [r * 1.15, 0.02, tone], [r, 0.33, hand], [r * 0.8, 0.37, hand], [0, 0.4, hand]], 8, [side * 0.135, 0.8, 0.01], [side * 0.14, -1, 0.05]); };
  const tube = (b: Body, at: V, lean: V, long: number, hand: number) => turn(b, [[0, 0, 0], [0.042, 0.02, 0], [0.037, long * 0.8, hand], [0.03, long * 0.94, hand], [0, long, hand]], 8, at, lean);
  const leg = (b: Body, side: number, tone: number, top = 0.46) => turn(b, [[0.045, 0.015, 3], [0.045, 0.05, tone], [0.052, top * 0.5, tone], [0.066, top, tone]], 9, [side * 0.062, 0, 0]);
  const robe = body(); turn(robe, [[0.155, 0.015, 0], [0.14, 0.12, 0], [0.12, 0.42, 0], [0.125, 0.62, 0], [0.15, 0.78, 0], [0.11, 0.835, 0], [0.04, 0.86, 0]], 16, [0, 0, 0], [0, 1, 0], 0.72); arm(robe, 1, 0); arm(robe, -1, 0); ballAt(robe, [0, 0.915, 0.008], 0.062, 2); turn(robe, [[0.125, 0.79, 1], [0.098, 0.85, 1], [0.078, 0.91, 1], [0.074, 0.955, 1], [0.05, 0.988, 1], [0, 1, 1]], 14, [0, 0, -0.018]); turn(robe, [[0.073, 0.962, 3], [0.08, 0.97, 3], [0.073, 0.979, 3]], 14, [0, 0, -0.018]);
  const abaya = body(); turn(abaya, [[0.19, 0.012, 0], [0.165, 0.14, 0], [0.135, 0.42, 0], [0.128, 0.6, 0], [0.145, 0.76, 0], [0.105, 0.83, 0], [0.04, 0.86, 0]], 16, [0, 0, 0], [0, 1, 0], 0.76); tube(abaya, [0.13, 0.8, 0.01], [0.42, -1, 0.05], 0.4, 2); tube(abaya, [-0.13, 0.8, 0.01], [-0.62, -1, 0], 0.21, 0); tube(abaya, [-0.256, 0.6, 0.01], [0.78, -0.85, 0.25], 0.17, 2); ballAt(abaya, [0, 0.91, 0.02], 0.058, 2); turn(abaya, [[0.135, 0.77, 1], [0.1, 0.84, 1], [0.079, 0.9, 1], [0.076, 0.95, 1], [0.05, 0.985, 1], [0, 1, 1]], 14, [0, 0, -0.014]);
  const shirt = body(); leg(shirt, 1, 1); leg(shirt, -1, 1); turn(shirt, [[0.115, 0.44, 0], [0.115, 0.6, 0], [0.145, 0.77, 0], [0.1, 0.835, 0], [0.038, 0.855, 2], [0.034, 0.88, 2]], 14, [0, 0, 0], [0, 1, 0], 0.68); arm(shirt, 1, 0); arm(shirt, -1, 0); ballAt(shirt, [0, 0.925, 0.006], 0.062, 2); turn(shirt, [[0.066, 0.93, 3], [0.068, 0.96, 3], [0.045, 0.995, 3], [0, 1.003, 3]], 12, [0, 0, -0.01]);
  const dress = body(); leg(dress, 1, 2, 0.3); leg(dress, -1, 2, 0.3); turn(dress, [[0.165, 0.24, 0], [0.13, 0.42, 0], [0.095, 0.6, 0], [0.128, 0.76, 0], [0.09, 0.83, 0], [0.036, 0.855, 2], [0.032, 0.88, 2]], 14, [0, 0, 0], [0, 1, 0], 0.7); arm(dress, 1, 2, 0.029); arm(dress, -1, 2, 0.029); ballAt(dress, [0, 0.922, 0.012], 0.058, 2); turn(dress, [[0.07, 0.8, 3], [0.078, 0.88, 3], [0.074, 0.95, 3], [0.046, 0.993, 3], [0, 1.003, 3]], 12, [0, 0, -0.02]);
  const worker = body(); leg(worker, 1, 1); leg(worker, -1, 1); turn(worker, [[0.12, 0.44, 0], [0.122, 0.58, 0], [0.124, 0.6, 1], [0.128, 0.64, 0], [0.15, 0.77, 0], [0.1, 0.835, 0], [0.038, 0.855, 2], [0.034, 0.88, 2]], 14, [0, 0, 0], [0, 1, 0], 0.7); arm(worker, 1, 0); arm(worker, -1, 0); ballAt(worker, [0, 0.915, 0.006], 0.06, 2); turn(worker, [[0.098, 0.945, 0], [0.074, 0.952, 0], [0.066, 0.985, 0], [0.036, 1.012, 0], [0, 1.02, 0]], 14);
  const child = body(); leg(child, 1, 1, 0.38); leg(child, -1, 1, 0.38); turn(child, [[0.125, 0.36, 0], [0.13, 0.5, 0], [0.14, 0.68, 0], [0.09, 0.735, 0], [0.04, 0.76, 2], [0.04, 0.78, 2]], 12, [0, 0, 0], [0, 1, 0], 0.75); turn(child, [[0, 0, 0], [0.04, 0.02, 0], [0.034, 0.25, 2], [0, 0.31, 2]], 8, [0.13, 0.7, 0], [0.2, -1, 0]); turn(child, [[0, 0, 0], [0.04, 0.02, 0], [0.034, 0.25, 2], [0, 0.31, 2]], 8, [-0.13, 0.7, 0], [-0.2, -1, 0]); ballAt(child, [0, 0.88, 0.006], 0.098, 2, 14, 1.05); turn(child, [[0.103, 0.88, 3], [0.1, 0.93, 3], [0.066, 0.985, 3], [0, 1, 3]], 12, [0, 0, -0.012]);
  return [robe, abaya, shirt, dress, worker, child];
}
