import { cover } from "./mold.ts";
import type { Result } from "./mold.ts";
import { dice } from "./summer.ts";

/**
 * Where the mold is, once and for all: every spot in the dish gets its place in the queue, from 0 (first) to 1 (last).
 * At an index that means "30 percent covered", exactly the first 30 percent of the queue is grown over.
 */
export const SIZE = 288;
export type Dish = { /** Queue, colony, fold, and distance to the middle of the colony, for each spot. */ data: Float32Array; size: number };
export function dish(seed: number, size = SIZE): Dish {
  const r = dice(seed * 7919 + 13), many = 15 + Math.floor(r() * 5), spots: { x: number; y: number; from: number; speed: number; id: number; wob: number[] }[] = [];
  for (let tries = 0; spots.length < many && tries < 600; tries++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.9, x = Math.cos(a) * q, y = Math.sin(a) * q; if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 0.2)) continue; spots.push({ x, y, from: spots.length < 3 ? r() * 0.05 : 0.05 + r() * 0.5, speed: 0.55 + r() * 0.75, id: r(), wob: [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28] }); }
  const data = new Float32Array(size * size * 4), come = new Float32Array(size * size).fill(Infinity), inside: number[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = ((i + 0.5) / size) * 2 - 1, y = ((j + 0.5) / size) * 2 - 1, o = j * size + i, far = Math.hypot(x, y); let best = Infinity, id = 0, fold = 0, away = 0;
    for (const s of spots) { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy); if (s.from + d / 1.4 > best) continue; const a = Math.atan2(dy, dx), edge = 1 + 0.05 * Math.sin(a * 3 + s.wob[0]) + 0.035 * Math.sin(a * 7 + s.wob[1]) + 0.02 * Math.sin(a * 17 + s.wob[2] + d * 9) + 0.012 * Math.sin(a * 41 + s.wob[3]), t = s.from + (d * edge) / s.speed; if (t < best) { best = t; id = s.id; fold = 0.5 + 0.5 * Math.sin(a * 11 + s.wob[1] + Math.sin(d * 14 + s.wob[0]) * 0.8); away = d; } }
    data[o * 4 + 1] = id; data[o * 4 + 2] = fold; data[o * 4 + 3] = away; if (far <= 1) { come[o] = best; inside.push(o); } else data[o * 4] = 2;
  }
  inside.sort((a, b) => come[a] - come[b]); inside.forEach((o, k) => { data[o * 4] = k / inside.length; });
  // The ring outside the dish copies its neighbor, so the picture has no hard border when it is scaled.
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const o = j * size + i; if (data[o * 4] < 2) continue; const x = ((i + 0.5) / size) * 2 - 1, y = ((j + 0.5) / size) * 2 - 1, l = Math.hypot(x, y) * 1.012, q = Math.min(size - 1, Math.max(0, Math.floor(((x / l + 1) / 2) * size))), w = Math.min(size - 1, Math.max(0, Math.floor(((y / l + 1) / 2) * size))), n = (w * size + q) * 4; data[o * 4] = data[n] < 2 ? data[n] : 1; }
  return { data, size };
}
/** For each part of the queue: the day it was grown over. 9999 if never. */
export const STEPS = 256;
export function when(r: Result, days: number): Float32Array { const out = new Float32Array(STEPS).fill(9999); let k = 0, top = 0; for (let i = 0; i < r.index.length && k < STEPS; i++) { top = Math.max(top, r.index[i]); const c = top > 0.02 ? cover(top) : 0; while (k < STEPS && k / STEPS < c) out[k++] = Math.min(days, i / 24); } return out; }
