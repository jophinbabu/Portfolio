"use client";
import { useState } from "react";
import { CLOSE, HOURS, OPEN, clock, shareBy } from "./lib/day.ts";
import type { Shape } from "./lib/day.ts";
import { range } from "./lib/plan.ts";
import styles from "./zero.module.css";

const SHAPES: [Shape, string][] = [["normal", "Normal day"], ["ramadan", "Ramadan"]];
const W = 960, H = 250, STEP = W / (CLOSE - OPEN), TALL = Math.max(...HOURS.normal, ...HOURS.ramadan);

export default function Column() {
  const [sent, setSent] = useState(20), [hour, setHour] = useState(14), [shape, setShape] = useState<Shape>("normal");
  // The page shows this division, so it uses the share as it is printed.
  const share = Math.max(0.01, Math.round(shareBy(hour, shape) * 100) / 100), all = Math.round(sent / share), [low, high] = range(sent, hour, shape), far = all > 3 * sent, x = (hour - OPEN) * STEP;
  const of100 = Math.round(share * 100);
  return (
    <section className={styles.column} aria-labelledby="columnTitle">
      <div className={styles.say}>
        <h2 id="columnTitle">It takes one more column</h2>
        <p>Sent, sold and came back are already in the report. Add the time of the last sale, and the hidden people can be counted.</p>
        <div className={styles.sheet}><table>
          <thead><tr><th scope="col">Sent</th><th scope="col">Sold</th><th scope="col">Came back</th><th scope="col">Last one sold at</th></tr></thead>
          <tbody><tr><td><input type="number" aria-label="Bottles sent" min={5} max={99} value={sent} onChange={(e) => setSent(Math.min(99, Math.max(1, Math.round(Number(e.target.value)) || 1)))} /></td><td>{sent}</td><td>0</td><td className={styles.fresh}>{clock(hour)}</td></tr></tbody>
        </table></div>
      </div>
      <div className={styles.guess}>
        <div className={styles.shapes} role="radiogroup" aria-label="Kind of day">
          {SHAPES.map(([id, name]) => <label key={id}><input type="radio" name="shape" checked={shape === id} onChange={() => setShape(id)} /><span>{name}</span></label>)}
        </div>
        <svg viewBox={`0 -8 ${W} ${H + 8}`} role="img" aria-label={`Customers by hour. ${of100} of 100 have come by ${clock(hour)}.`} preserveAspectRatio="none">
          <clipPath id="came"><rect x={0} y={-8} width={x} height={H + 8} /></clipPath>
          {[false, true].map((filled) => (
            <g key={String(filled)} clipPath={filled ? "url(#came)" : undefined} className={filled ? styles.full : styles.open}>
              {HOURS[shape].map((n, i) => <rect key={i} x={i * STEP + 4} width={STEP - 8} y={H - (n / TALL) * H} height={(n / TALL) * H} rx={6} vectorEffect="non-scaling-stroke" />)}
            </g>
          ))}
        </svg>
        <label className={styles.when}><span className={styles.hidden}>Time of the last sale</span>
          <input type="range" min={OPEN + 1} max={CLOSE} step={0.25} value={hour} aria-valuetext={clock(hour)} onChange={(e) => setHour(Number(e.target.value))} />
        </label>
        <p className={styles.ticks} aria-hidden="true"><span>7 AM</span><span>11 AM</span><span>3 PM</span><span>7 PM</span><span>11 PM</span></p>
        <div className={styles.answer} aria-live="polite">
          <p className={styles.big}>{hour >= CLOSE ? `All ${sent} people found one` : far ? `More than ${3 * sent} people` : `About ${all} people wanted one`}</p>
          <p>{hour >= CLOSE ? "The last bottle went at closing time, so nothing is hidden."
            : far ? `Only ${of100} of 100 customers have come by ${clock(hour)}. That is too early for a fair number, so the plan sends ${3 * sent} at most and looks again tomorrow.`
            : `By ${clock(hour)}, ${of100} of 100 customers have come. ${sent} divided by ${share.toFixed(2)} is ${all}. One day alone is a rough guess, between ${low} and ${high}. Two weeks together are much closer.`}</p>
          <p>{shape === "ramadan" ? "In Ramadan most people shop before sunset, so the same time means something else. My numbers for this are a guess. Yours are in your sales." : "Move the time. Then try Ramadan, when the day has another shape."}</p>
        </div>
      </div>
    </section>
  );
}
