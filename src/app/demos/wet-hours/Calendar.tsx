"use client";
import { useEffect, useRef } from "react";
import type { Log, Result } from "./lib/mold";
import { dateOf } from "./lib/story";
import styles from "./wet.module.css";

export const TONES = ["#dfe6df", "#8fbbe0", "#174f8a"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Every hour of the log as one small box: days from left to right, midnight to midnight from top to bottom. */
export default function Calendar({ log, result, hour, move, name }: { log: Log; result: Result; hour: number; move: (h: number) => void; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), n = log.t.length, shift = new Date(log.start).getUTCHours(), days = Math.ceil((n + shift) / 24), marks: { at: number; name: string }[] = [];
  for (let d = 0; d < days; d++) { const x = new Date(log.start + (d * 24 - shift) * 36e5); if (d === 0 || x.getUTCDate() === 1) { const at = d / days; if (!marks.length || at - marks[marks.length - 1].at > 0.06) marks.push({ at, name: SHORT[x.getUTCMonth()] }); } }
  useEffect(() => {
    const c = canvas.current!, draw = () => {
      const k = Math.min(devicePixelRatio, 2), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k), g = c.getContext("2d"); if (!g || !w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.clearRect(0, 0, w, h); const X = (d: number) => Math.round((d / days) * w), Y = (q: number) => Math.round((q / 24) * h);
      for (let i = 0; i < n; i++) { const o = i + shift, d = Math.floor(o / 24), q = o % 24, s = result.state[i], x = X(d), y = Y(q), a = X(d + 1) - x, b = Y(q + 1) - y; if (s === 3) { g.fillStyle = "#fff"; g.fillRect(x, y, a, b); g.fillStyle = "#c2185b"; g.fillRect(x, y + (b >> 1), a, Math.max(1, Math.round(k * 0.7))); continue; } g.globalAlpha = i <= hour ? 1 : 0.28; g.fillStyle = TONES[s]; g.fillRect(x, y, Math.max(1, a - (a > 5 ? 1 : 0)), b); } g.globalAlpha = 1;
      const at = X((hour + shift) / 24); g.fillStyle = "#241a20"; g.fillRect(Math.min(w - 2, at), 0, Math.max(2, Math.round(2 * k)), h);
    }; draw(); const watch = new ResizeObserver(draw); watch.observe(c); return () => watch.disconnect();
  }, [log, result, hour, n, shift, days]);
  const jump = (e: React.PointerEvent) => { if (e.type === "pointermove" && !(e.buttons & 1)) return; const b = e.currentTarget.getBoundingClientRect(); move(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * days * 24 - shift)))); };
  return (
    <div className={styles.calendar}>
      <div className={styles.hours} aria-hidden="true"><span>Midnight</span><span>Noon</span><span>Midnight</span></div>
      <div className={styles.grid} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); jump(e); }} onPointerMove={jump}>
        <canvas ref={canvas} role="img" aria-label={`${name}: ${result.wet} hours with water and ${result.damp - result.wet} more hours damp enough for mold, out of ${result.known} hours`} />
      </div>
      <div className={styles.months} aria-hidden="true">{marks.map((m) => <span key={m.at} style={{ left: `${m.at * 100}%` }}>{m.name}</span>)}</div>
      <input type="range" min={0} max={n - 1} step={24} value={hour} onChange={(e) => move(Math.min(n - 1, +e.target.value))} aria-label="Day" aria-valuetext={dateOf(log, hour)} />
    </div>
  );
}
