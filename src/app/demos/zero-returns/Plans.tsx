"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DAYS, FIRST, MEMORY, WEEKS, run, total } from "./lib/plan.ts";
import type { Day } from "./lib/plan.ts";
import styles from "./zero.module.css";

const percent = (x: number) => `${Math.round(x * 100)}%`;
const many = (n: number) => n.toLocaleString("en-US");
const EXTRA = [0, 1, 2, 3, 4];

/** One mark for each bottle or person: sold, came back, or left with nothing. */
function Marks({ days, top, name, shown }: { days: Day[]; top: number; name: string; shown: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = canvas.current!;
    const draw = () => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(devicePixelRatio, 2.5), g = el.getContext("2d")!;
      if (el.width !== Math.round(w * dpr)) el.width = Math.round(w * dpr);
      if (el.height !== Math.round(h * dpr)) el.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const cw = w / days.length, uh = h / top, gapX = Math.min(4, cw * 0.24), gapY = uh > 3.4 ? 1.1 : 0.7, r = Math.min(2, uh / 3);
      days.slice(0, shown).forEach((d, i) => {
        const x = i * cw + gapX / 2, bw = cw - gapX;
        for (let u = 0; u < Math.max(d.sent, d.wanted); u++) {
          const y = h - (u + 1) * uh + gapY / 2, bh = uh - gapY;
          g.beginPath();
          if (u < d.sold) { g.fillStyle = "#ff9a24"; g.roundRect(x, y, bw, bh, r); g.fill(); }
          else if (u < d.sent) { g.fillStyle = "#f7c8d8"; g.roundRect(x, y, bw, bh, r); g.fill(); }
          else { g.strokeStyle = "#f7c8d8b8"; g.lineWidth = 0.8; g.roundRect(x + 0.4, y + 0.4, bw - 0.8, bh - 0.8, r); g.stroke(); }
        }
        if (i === at) { g.fillStyle = "#ffffff26"; g.fillRect(i * cw, 0, cw, h); }
      });
    };
    draw();
    const watch = new ResizeObserver(draw); watch.observe(el);
    return () => watch.disconnect();
  }, [days, top, shown, at]);
  const day = at === null ? null : days[at];
  return (
    <figure className={styles.marks}>
      <canvas ref={canvas} role="img" aria-label={`${name}, day by day. The table below has the same numbers.`}
        onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), i = Math.floor(((e.clientX - b.left) / b.width) * days.length); setAt(i >= 0 && i < shown ? i : null); }} onPointerLeave={() => setAt(null)} />
      <figcaption>{day ? `Day ${at! + 1}: ${day.sent} sent, ${day.sold} sold, ${day.returned} came back, ${day.missed} found nothing` : `Day 1 to day ${DAYS}`}</figcaption>
    </figure>
  );
}

export default function Plans() {
  const [pick, setPick] = useState<"A" | "B" | null>(null);
  const [extra, setExtra] = useState(0);
  const [shown, setShown] = useState(0);
  const a = useMemo(() => run(FIRST, "sales", extra), [extra]), b = useMemo(() => run(FIRST, "clock", extra), [extra]);
  const A = useMemo(() => total(a), [a]), B = useMemo(() => total(b), [b]);
  // The choice is always shown with the plain rule, without extra bottles.
  const report = useMemo(() => ({ A: total(run(FIRST, "sales")), B: total(run(FIRST, "clock")) }), []);
  const top = useMemo(() => Math.max(...a.map((d) => d.wanted), ...a.map((d) => d.sent), ...b.map((d) => d.sent)) + 1, [a, b]);
  const answer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pick) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { const now = requestAnimationFrame(() => setShown(DAYS)); return () => cancelAnimationFrame(now); }
    let frame = 0, start = 0;
    const step = (t: number) => { start ||= t; const n = Math.min(DAYS, Math.floor((t - start) / 60)); setShown(n); if (n < DAYS) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [pick]);

  const choose = (p: "A" | "B") => { setPick(p); requestAnimationFrame(() => {
    answer.current?.focus({ preventScroll: true });
    answer.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }); };
  const peak = b.findIndex((d) => d.sent >= FIRST.mean) + 1;

  return (
    <section className={styles.plans} id="plans" aria-labelledby="plansTitle">
      <div className={styles.ask}>
        <h2 id="plansTitle">Two plans learn from this shop. Which one would you keep?</h2>
        <p>Both see the same customers for {WEEKS} weeks. Both send the average of the last {MEMORY} days. They only disagree about what happened on a day when the shelf ran empty. This is what the report says:</p>
      </div>
      <div className={styles.choice}>
        {(["A", "B"] as const).map((p) => (
          <div key={p} className={styles.card} data-picked={pick === p}>
            <h3>Plan {p}</h3>
            <dl>
              <div><dt>Forecast compared with sales</dt><dd>{percent(report[p].accuracy)} right</dd></div>
              <div><dt>Bottles that came back</dt><dd>{many(report[p].returned)}</dd></div>
            </dl>
            <button className={styles.main} onClick={() => choose(p)} aria-pressed={pick === p}>Keep plan {p}</button>
          </div>
        ))}
      </div>

      {pick && (
        <div className={styles.truth} ref={answer} tabIndex={-1}>
          <h3>{pick === "A" ? "The report says A. The shelf says B." : "Yes. But the report would have picked A."}</h3>
          <p>Plan A thinks {FIRST.start} people want juice, so it sends {FIRST.start}, so {FIRST.start} are sold. Its forecast is right because it decides the answer.</p>
          <ul className={styles.key}><li data-k="sold">Sold</li><li data-k="back">Came back</li><li data-k="none">Found nothing</li></ul>
          <div className={styles.lane}>
            <div><h4>Plan A learns from sales</h4><p><b>{many(A.missed)}</b> people found nothing. <b>{many(A.returned)}</b> bottles came back.</p></div>
            <Marks days={a} top={top} name="Plan A" shown={shown} />
          </div>
          <div className={styles.lane}>
            <div><h4>Plan B also knows when the shelf ran empty</h4><p><b>{many(B.missed)}</b> people found nothing. <b>{many(B.returned)}</b> bottles came back.</p></div>
            <Marks days={b} top={top} name="Plan B" shown={shown} />
          </div>
          <p className={styles.result}>Plan B sold <b>{many(B.sold - A.sold)} more bottles</b> in {WEEKS} weeks, and {many(B.returned - A.returned)} more came back.{peak > 0 && ` It reached ${FIRST.mean} a day on day ${peak}.`}</p>
          <fieldset className={styles.extra}>
            <legend>A careful team adds a few extra bottles. Does that save plan A?</legend>
            <div>{EXTRA.map((n) => <label key={n}><input type="radio" name="extra" checked={extra === n} onChange={() => { setExtra(n); setShown(DAYS); }} /><span>{n === 0 ? "None" : `${n} a day`}</span></label>)}</div>
            <p aria-live="polite">{extra === 0 ? "Without extra bottles, plan A never finds out." : `Partly. It climbs slowly, and still leaves ${many(A.missed - B.missed)} more people with nothing than plan B.`}</p>
          </fieldset>
          <details className={styles.table}>
            <summary>The same numbers week by week</summary>
            <div><table>
              <thead><tr><th scope="col">Week</th><th scope="col">Wanted</th><th scope="col">A sold</th><th scope="col">A came back</th><th scope="col">A found nothing</th><th scope="col">B sold</th><th scope="col">B came back</th><th scope="col">B found nothing</th></tr></thead>
              <tbody>{Array.from({ length: WEEKS }, (_, w) => { const x = total(a.slice(w * 7, w * 7 + 7)), y = total(b.slice(w * 7, w * 7 + 7)); return <tr key={w}><th scope="row">{w + 1}</th><td>{x.wanted}</td><td>{x.sold}</td><td>{x.returned}</td><td>{x.missed}</td><td>{y.sold}</td><td>{y.returned}</td><td>{y.missed}</td></tr>; })}</tbody>
            </table></div>
          </details>
        </div>
      )}
    </section>
  );
}
