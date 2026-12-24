import type { Point } from "./drawing.ts";

/** Lines that the page draws by itself, one point at a time, as a finger would. */
export type Kind = "sample" | "ruler" | "circle" | "scribble";
type Area = { x: number; y: number; w: number; h: number };
const TICK = 1000 / 60;
/** A small dice, so the first line looks the same for everybody. */
export function dice(seed: number) { let s = seed % 2147483647 || 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
export function draw(kind: Kind, area: Area, random: () => number): Point[] {
  const cx = area.x + area.w / 2, cy = area.y + area.h / 2, r = Math.min(area.w, area.h) / 2, wild = () => Math.sqrt(-2 * Math.log(1 - random() * 0.999999)) * Math.cos(2 * Math.PI * random()), out: Point[] = [];
  if (kind === "ruler") { const step = Math.max(4, Math.round((area.w * 0.78) / 96)); for (let i = 0; i < 96; i++) out.push({ x: Math.round(cx - step * 48) + i * step, y: Math.round(cy), t: i * TICK }); return out; }
  if (kind === "circle") { for (let i = 0; i < 118; i++) { const a = (i / 100) * Math.PI * 2 - 1; out.push({ x: cx + Math.cos(a) * r * 0.72, y: cy + Math.sin(a) * r * 0.72, t: i * TICK }); } return out; }
  if (kind === "sample") { const high = area.h / 2 / 0.86, wide = Math.min(area.w / 2 / 1.3, high * 1.45); let t = 0; for (let i = 0; i < 118; i++) { const a = (i / 118) * Math.PI * 2; t += TICK + wild() * 1.4; out.push({ x: cx + wide * (0.95 * Math.sin(a * 2 + 0.5) + 0.34 * Math.sin(a * 5.1)) + wild() * 1.6, y: cy + high * (0.52 * Math.sin(a * 3 + 1.2) + 0.3 * Math.cos(a * 1.4 + 2.2)) + wild() * 1.6, t }); } return out; }
  let x = cx, y = cy, vx = 8, vy = -6, t = 0; for (let i = 0; i < 132; i++) { vx = (vx + wild() * 6 - (x - cx) * 0.05) * 0.94; vy = (vy + wild() * 6 - (y - cy) * 0.07) * 0.94; x = Math.max(area.x, Math.min(area.x + area.w, x + vx)); y = Math.max(area.y, Math.min(area.y + area.h, y + vy)); t += TICK + wild() * 1.4; const b = out[out.length - 1]; if (!b || Math.hypot(x - b.x, y - b.y) >= 3) out.push({ x, y, t }); }
  return out;
}
