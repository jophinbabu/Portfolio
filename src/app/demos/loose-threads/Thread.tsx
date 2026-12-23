"use client";

import { useEffect, useRef } from "react";
import styles from "./threads.module.css";

export type Run = { id: string; cloth: string; paper: string; ticks: string; whole: string };
export type Tail = { id: string; d: string };

/** The thread itself: loose ends beside the claims, and the pulled one running through the cells it depends on. */
export default function Thread({ run, tails, play, quick, onDone }: { run: Run | null; tails: Tail[]; play: number; quick: boolean; onDone: () => void }) {
  const line = useRef<SVGPathElement>(null), needle = useRef<SVGGElement>(null);
  const done = useRef(onDone), played = useRef(0);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const whole = run?.whole ?? "";
  useEffect(() => {
    const path = line.current;
    if (!path || !whole) return;
    const total = path.getTotalLength();
    const place = (p: number) => {
      path.style.strokeDasharray = `${total} ${total}`; path.style.strokeDashoffset = `${total * (1 - p)}`;
      const at = path.getPointAtLength(total * p), was = path.getPointAtLength(Math.max(0, total * p - 3));
      needle.current?.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${(Math.atan2(at.y - was.y, at.x - was.x) * 180) / Math.PI})`);
    };
    if (played.current === play) { place(1); return; }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = calm ? 0 : quick ? 300 : Math.min(2000, 700 + total * 0.35);
    let frame = 0;
    const t0 = performance.now();
    place(0);
    const step = (t: number) => {
      const p = ms ? Math.min(1, (t - t0) / ms) : 1;
      place(p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
      if (p < 1) frame = requestAnimationFrame(step); else { played.current = play; done.current(); }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [whole, play, quick]);

  return (
    <svg className={styles.threads} aria-hidden="true">
      {tails.map((t) => <g key={t.id}><path d={t.d} className={styles.edge} /><path d={t.d} className={styles.yarn} /></g>)}
      {run && (
        <>
          <mask id="pulled" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path ref={line} d={run.whole} fill="none" stroke="#fff" strokeWidth="30" /></mask>
          <g mask="url(#pulled)">
            <path d={run.cloth} className={styles.edge} /><path d={run.cloth} className={styles.yarn} />
            <path d={run.paper} className={styles.edge} data-sewn /><path d={run.paper} className={styles.yarn} data-sewn />
            <path d={run.ticks} className={styles.edge} /><path d={run.ticks} className={styles.yarn} />
          </g>
          <g ref={needle}><path d="M-2 0C6 -3.4 24 -2.4 40 0C24 2.4 6 3.4 -2 0Z" fill="#e8edf6" stroke="#4a5877" strokeWidth="1" /><path d="M4 0h8" stroke="#4a5877" strokeWidth="1.6" strokeLinecap="round" /></g>
        </>
      )}
    </svg>
  );
}
