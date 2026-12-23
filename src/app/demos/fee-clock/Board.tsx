"use client";

import { aed, billed, changeDays, dueDay, long, refundPercent, short, standing, total, type Day, type Fils, type Placement, type Standing, type Terms } from "./lib/fee.ts";
import { FROM, TO, TODAY } from "./lib/sample.ts";
import styles from "./clock.module.css";

const place = (d: Day) => (Math.min(TO, Math.max(FROM, d)) - FROM) / (TO - FROM);
const MONTHS = Array.from({ length: 8 }, (_, i) => Date.UTC(2026, 8 + i, 1) / 86_400_000);
const ORDER: (keyof Standing)[] = ["safe", "refundable", "due", "overdue", "giveBack"];

interface Props { placements: Placement[]; terms: Terms; on: Day; onDay: (d: Day) => void; chosen: string; onChoose: (id: string) => void }

export default function Board({ placements, terms, on, onDay, chosen, onChoose }: Props) {
  const all = [...new Set(placements.flatMap((p) => changeDays(p, terms)))].sort((a, b) => a - b);
  const most = billed(total(placements, terms, TO));

  return (
    <div className={styles.board} style={{ "--on": place(on) } as React.CSSProperties}>
      <div className={styles.dayRow}>
        <label htmlFor="day">Drag the day</label>
        <input id="day" type="range" min={FROM} max={TO} value={on} aria-valuetext={long(on)} onChange={(e) => onDay(Number(e.target.value))} />
      </div>
      <div className={styles.allRow}>
        <span className={styles.who}><b>All fees</b></span>
        <Track days={all} at={(d) => total(placements, terms, d)} full={most} tall />
        <span className={styles.status}>{aed(billed(total(placements, terms, on)))} billed</span>
      </div>
      <ul>
        {placements.map((p) => (
          <li key={p.id}>
            <button type="button" aria-pressed={p.id === chosen} onClick={() => onChoose(p.id)}>
              <span className={styles.who}><b>{p.role}</b> <small>{p.client}, {aed(p.fee)}</small></span>
              <Track days={changeDays(p, terms)} at={(d) => standing(p, terms, d)} full={p.fee} />
              <span className={styles.status} data-late={standing(p, terms, on).overdue > 0 || standing(p, terms, on).giveBack > 0}>{status(p, terms, on)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.months} aria-hidden>
        <div>
          {MONTHS.map((m) => <span key={m} style={{ left: `${place(m) * 100}%` }}>{short(m).slice(2)}</span>)}
          <b style={{ left: `${place(TODAY) * 100}%` }}>Today</b>
        </div>
      </div>
    </div>
  );
}

function status(p: Placement, t: Terms, on: Day): string {
  const s = standing(p, t, on);
  if (on < p.start) return `Starts ${short(p.start)}`;
  if (s.giveBack) return `Give back ${aed(s.giveBack)}`;
  if (s.overdue) return `${on - dueDay(p, t)} ${on - dueDay(p, t) === 1 ? "day" : "days"} late`;
  if (s.due) return `Due ${short(dueDay(p, t))}`;
  if (s.refundable) return `${refundPercent(p, t, on)}% at risk until ${short(changeDays(p, t).find((d) => d > on && standing(p, t, d).refundable < s.refundable)! - 1)}`;
  return p.left !== undefined && p.left <= on ? "Candidate left" : "All safe";
}

/** The fee over time. Black is safe, hazard tape can still go back, an outline is not paid. */
function Track({ days, at, full, tall }: { days: Day[]; at: (d: Day) => Standing; full: Fils; tall?: boolean }) {
  const stops = [...days.filter((d) => d < TO), TO];
  const runs: { key: keyof Standing; from: Day; to: Day; y: number; h: number }[] = [];
  const last = new Map<keyof Standing, (typeof runs)[number]>();
  for (let i = 0; i < stops.length - 1; i++) {
    const s = at(stops[i]);
    let y = 100;
    for (const key of ORDER) {
      const h = full ? (s[key] / full) * 100 : 0;
      y -= h;
      const before = last.get(key);
      if (before && before.to === stops[i] && before.y === y && before.h === h) before.to = stops[i + 1];
      else if (h > 0) {
        const run = { key, from: stops[i], to: stops[i + 1], y, h };
        runs.push(run);
        last.set(key, run);
      }
    }
  }
  return (
    <span className={styles.track} data-tall={tall}>
      <svg aria-hidden shapeRendering="crispEdges">
        <defs><pattern id={tall ? "tape-tall" : "tape"} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ffc914" /><rect width="7" height="14" fill="#161616" /></pattern></defs>
        {runs.map((r) => <rect key={`${r.key}${r.from}`} data-state={r.key} x={`${place(r.from) * 100}%`} y={`${r.y}%`} width={`${(place(r.to) - place(r.from)) * 100}%`} height={`${r.h}%`} />)}
      </svg>
      <i />
    </span>
  );
}
