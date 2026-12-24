"use client";
import { useEffect, useRef, useState } from "react";
import { dish, when } from "./lib/colony";
import type { Dish } from "./lib/colony";
import { cover, LIMIT, meaning } from "./lib/mold";
import type { Log, Result } from "./lib/mold";
import { Scene } from "./lib/scene";
import type { Spot } from "./lib/scene";
import { num } from "./lib/story";
import styles from "./wet.module.css";

type Props = { log: Log; results: Result[]; before: Result[] | null; hour: number; chosen: number; choose: (i: number) => void };
/** Without WebGL the same dishes are painted flat. */
function paint(c: HTMLCanvasElement, d: Dish[], grown: number[], spots: Spot[], w: number, h: number) {
  const g = c.getContext("2d"); if (!g) return; const k = Math.min(devicePixelRatio, 2); c.width = w * k; c.height = h * k; g.scale(k, k); g.fillStyle = "#f3f6f2"; g.fillRect(0, 0, w, h); const small = document.createElement("canvas"), tones = [[52, 54, 38], [86, 104, 60], [62, 106, 98], [122, 112, 58]];
  spots.forEach((s, i) => { if (!d[i]) return; const n = d[i].size, img = new ImageData(n, n); for (let o = 0; o < n * n; o++) { const x = ((o % n) / n) * 2 - 1, y = (Math.floor(o / n) / n) * 2 - 1, on = d[i].data[o * 4] < grown[i], t = tones[Math.min(3, Math.floor(d[i].data[o * 4 + 1] * 4))]; img.data.set(x * x + y * y > 1 ? [0, 0, 0, 0] : on ? [...t, 255] : [226, 42, 118, 255], o * 4); } small.width = small.height = n; small.getContext("2d")!.putImageData(img, 0, 0); g.drawImage(small, s.x - s.r, s.y - s.r * 0.86, s.r * 2, s.r * 1.72); g.strokeStyle = "#b9a5af"; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y, s.r, s.r * 0.86, 0, 0, 7); g.stroke(); });
}
export default function Dishes({ log, results, before, hour, chosen, choose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), plain = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), [flat, setFlat] = useState(false), [spots, setSpots] = useState<Spot[]>([]), [box, setBox] = useState({ w: 0, h: 0 }), [flats] = useState<{ d: Dish[] }>(() => ({ d: [] })), days = log.t.length / 24, many = log.places.length;
  useEffect(() => {
    let s: Scene | null = null; const c = canvas.current!, query = matchMedia("(prefers-reduced-motion: reduce)"), quiet = () => { if (s) s.calm = query.matches; }, own = (w: number, h: number): Spot[] => { const row = w / h > 1.55, r = row ? Math.min(w / 9.2, h / 2.1) : Math.min(w / 4.6, h / 4.6); return [0, 1, 2, 3].slice(0, many).map((i) => (row ? { x: w / 2 + (i - (many - 1) / 2) * r * 2.28, y: h / 2, r, low: h / 2 + r * 0.86 } : { x: (w / 2) * ((i % 2) + 0.5), y: h * (i < 2 ? 0.21 : 0.7), r, low: h * (i < 2 ? 0.21 : 0.7) + r * 0.86 })); };
    try { s = new Scene(c); s.onLost = () => { scene.current = null; setFlat(true); }; scene.current = s; } catch { queueMicrotask(() => setFlat(true)); }
    quiet(); query.addEventListener("change", quiet); const fit = () => { const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; setBox({ w, h }); setSpots(scene.current ? scene.current.size(w, h, devicePixelRatio, many) : own(w, h)); }, watch = new ResizeObserver(fit); watch.observe(c); return () => { watch.disconnect(); query.removeEventListener("change", quiet); s?.free3d(); scene.current = null; };
  }, [flat, many]);
  useEffect(() => { scene.current?.history(results.map((r) => when(r, days))); }, [results, days, flat, many]);
  useEffect(() => {
    const grown = results.map((r) => cover(r.index[hour] ?? 0) * ((r.index[hour] ?? 0) > 0.02 ? 1 : 0)), wet = results.map((r) => { let n = 0; for (let k = Math.max(0, hour - 23); k <= hour; k++) if (r.state[k] === 2) n++; return n / 24; });
    scene.current?.show({ day: hour / 24, cover: grown, wet, chosen }); if (flat && plain.current && box.w) { while (flats.d.length < 4) flats.d.push(dish([3, 8, 5, 21][flats.d.length], 120)); paint(plain.current, flats.d, grown, spots, box.w, box.h); }
  }, [results, hour, chosen, flat, spots, box, flats]);
  return (
    <div className={styles.table}>
      <canvas ref={canvas} className={`${styles.canvas} ${flat ? styles.gone : ""}`} aria-hidden="true" />{flat && <canvas ref={plain} className={styles.canvas} aria-hidden="true" />}
      <ul className={styles.labels}>
        {log.places.map((p, i) => {
          const s = spots[i], r = results[i], now = r.index[hour] ?? 0, old = before?.[i].index[hour] ?? now; let water = 0; for (let k = 0; k <= hour; k++) if (r.state[k] === 2) water++;
          return (
            <li key={p.name} style={s ? { left: s.x, top: s.low } : { visibility: "hidden" }}>
              <button type="button" aria-pressed={i === chosen} onClick={() => choose(i)} style={s ? { width: s.r * 2.1 } : undefined}>
                <span className={styles.hit} style={s ? { height: s.r * 1.9 } : undefined} /><span className={styles.marker}>{p.name}</span>
                <span className={styles.figures}><span><b className={water ? styles.water : ""}>{num(water)}</b> wet hours</span><span className={now >= LIMIT ? styles.bad : ""}>Mold <b>{now.toFixed(1)}</b> of 6{before && Math.abs(old - now) >= 0.05 ? <small>, was {old.toFixed(1)}</small> : null}</span></span>
                <span className={styles.says}>{meaning(now)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
