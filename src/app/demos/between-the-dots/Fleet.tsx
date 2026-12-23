"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { score, tally, trip, type Row } from "./lib/fleet";
import styles from "./dots.module.css";

const TRIPS = 2000, BATCH = 60, MARGIN = { metres: 5, kmh: 5 };
const n = (v: number) => v.toLocaleString("en");

function paint(canvas: HTMLCanvasElement | null, rows: Row[], kind: "line" | "margin", asked = 0) {
  if (!canvas) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, across = w < 420 ? 40 : 50, gap = w / across, h = gap * (TRIPS / across);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); canvas.style.height = `${h}px`; }
  const c = canvas.getContext("2d")!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, w, h);
  for (let i = 0; i < TRIPS; i++) {
    const r = rows[i], x = ((i % across) + 0.5) * gap, y = (Math.floor(i / across) + 0.5) * gap;
    const wrong = r && (kind === "line" ? r.line !== r.sped : r.margin !== "unsure" && (r.margin === "yes") !== r.sped), doubt = r && kind === "margin" && r.margin === "unsure", settled = doubt && (i % across) / across + (i / TRIPS) * 0.35 < asked * 1.4;
    c.fillStyle = !r ? "#1a5a60" : wrong ? "#ff6350" : settled ? "#e6fff6" : doubt ? "#ffbe3d" : "#6fb3ab";
    c.beginPath(); c.arc(x, y, gap * (wrong ? 0.46 : r ? 0.27 : 0.16), 0, Math.PI * 2); c.fill();
  }
}

export default function Fleet() {
  const [rows, setRows] = useState<Row[]>([]);
  const [took, setTook] = useState(0);
  const [seed, setSeed] = useState(0);
  const [asked, setAsked] = useState(0);
  const line = useRef<HTMLCanvasElement>(null), margin = useRef<HTMLCanvasElement>(null), frame = useRef(0), begun = useRef(false);

  const run = useCallback((from: number) => {
    cancelAnimationFrame(frame.current);
    const out: Row[] = [];
    let spent = 0;
    setSeed(from); setTook(0); setAsked(0);
    const some = () => {
      const start = performance.now();
      for (let i = 0; i < BATCH && out.length < TRIPS; i++) out.push(score(trip(from + out.length + 1), MARGIN));
      spent += performance.now() - start; setRows([...out]);
      if (out.length < TRIPS) frame.current = requestAnimationFrame(some); else {
        setTook(Math.max(1, Math.round(spent)));
        // The drives in doubt are settled from left to right.
        const began = performance.now(), calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const sweep = (now: number) => { const t = calm ? 1 : Math.min(1, Math.max(0, now - began - 700) / 1500); setAsked(t); if (t < 1) frame.current = requestAnimationFrame(sweep); };
        frame.current = requestAnimationFrame(sweep);
      }
    };
    frame.current = requestAnimationFrame(some);
  }, []);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => { if (e.isIntersecting && !begun.current) { begun.current = true; run(0); } }, { threshold: 0.1 });
    see.observe(line.current!);
    return () => { see.disconnect(); cancelAnimationFrame(frame.current); };
  }, [run]);
  useEffect(() => {
    const draw = () => { paint(line.current, rows, "line"); paint(margin.current, rows, "margin", asked); };
    draw(); window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [rows, asked]);

  const all = tally(rows), done = took > 0;
  return (
    <section className={styles.fleet} aria-labelledby="fleet">
      <div className={styles.fleetHead}>
        <h2 id="fleet">Now 2,000 drives</h2>
        <p>Every dot here is one made-up drive past a school, all of them close to the limit. Your browser knows the real drive each time, so it can mark both methods.</p>
      </div>
      <div className={styles.fields}>
        <figure>
          <canvas ref={line} role="img" aria-label={`Joining the dots: ${all.blamed + all.missed} wrong out of ${rows.length}`} />
          <figcaption>
            <h3>Joining the dots</h3>
            <p className={styles.score} data-bad="true">{n(all.blamed + all.missed)} wrong</p>
            <p>{n(all.blamed)} drivers blamed for nothing and {n(all.missed)} speeders missed.</p>
          </figcaption>
        </figure>
        <figure>
          <canvas ref={margin} role="img" aria-label={`Using the tube: ${all.wrong} wrong and ${all.unsure} in doubt out of ${rows.length}`} />
          <figcaption>
            <h3>Using the tube</h3>
            <p className={styles.score}>{n(all.wrong + all.wrongAfter)} wrong</p>
            <p>{n(all.unsure)} drives were in doubt. {all.unsure ? (all.extra / all.unsure).toFixed(1) : "0"} more dots each settled all of them.</p>
          </figcaption>
        </figure>
      </div>
      <div className={styles.fleetFoot}>
        <p className={styles.legend}><span><i data-kind="right" />Right</span><span><i data-kind="wrong" />Wrong</span><span><i data-kind="doubt" />In doubt</span><span><i data-kind="settled" />Right after asking again</span></p>
        <p>{done ? `${n(all.sent + all.extra)} dots sent instead of ${n(all.raw)}, which is ${Math.round((100 * (all.sent + all.extra)) / all.raw)}% of what was recorded. Your browser made and checked all 2,000 drives in ${(took / 1000).toFixed(took < 950 ? 2 : 1)} seconds.` : `${n(rows.length)} of 2,000 checked.`}</p>
        <button type="button" className={styles.truth} onClick={() => run(seed + TRIPS)} disabled={!done}>Run 2,000 new drives</button>
      </div>
    </section>
  );
}
