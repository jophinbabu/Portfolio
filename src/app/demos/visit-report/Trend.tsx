"use client";

import { useEffect, useRef, useState } from "react";
import { pace, type Plan, type Visit } from "./lib/report.ts";
import styles from "./visit.module.css";

interface Props { visits: Visit[]; plan: Plan; field: "walked" | "pain"; slots: number; active: number | null; onActive: (n: number | null) => void; justSaved: boolean }

const HEIGHT = 170;
const PAD = { left: 40, right: 14, top: 16, bottom: 26 };

/** One reading over the visits, plotted like the chart at the end of a hospital bed. */
export default function Trend({ visits, plan, field, slots, active, onActive, justSaved }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)));
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);

  const walking = field === "walked";
  const goal = walking ? plan.goalWalked : plan.goalPain;
  const top = walking ? 120 : 10;
  const step = walking ? 40 : 5;
  const inner = width - PAD.left - PAD.right;
  const col = inner / slots;
  const x = (visit: number) => PAD.left + (visit - 0.5) * col;
  const y = (v: number) => PAD.top + (1 - Math.min(v, top) / top) * (HEIGHT - PAD.top - PAD.bottom);
  const known = visits.filter((v) => v[field] !== null);
  const last = known.at(-1)!;
  const first = known[0];
  const unit = walking ? " m" : "";

  // The line stops at a visit with no reading, so a gap looks like a gap.
  const runs: Visit[][] = [];
  for (const v of visits) {
    if (v[field] === null) runs.push([]);
    else (runs.at(-1) ?? runs[runs.push([]) - 1]).push(v);
  }
  const slope = pace(visits, "walked");
  const reach = walking && slope > 0.5 && last.walked! < goal ? Math.min(slots, last.number + (goal - last.walked!) / slope) : null;
  const edge = PAD.left + plan.approved * col;
  const minor = Math.max(8, col / Math.max(1, Math.round(col / 11)));
  const name = walking ? "Walking distance, metres" : "Pain, 0 to 10";
  const place = (v: Visit) => (x(v.number) > width - 40 ? "end" : "middle");

  return (
    <figure className={styles.trend} ref={box}>
      <figcaption>{name}</figcaption>
      <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={`${name}: ${first[field]} on visit ${first.number}, ${last[field]} on visit ${last.number}. Goal ${goal}.`} onMouseLeave={() => onActive(null)}>
        <defs>
          <pattern id={`grid-${field}`} width={minor} height={minor} x={PAD.left} y={PAD.top} patternUnits="userSpaceOnUse"><path d={`M${minor} 0H0V${minor}`} fill="none" className={styles.minor} /></pattern>
        </defs>
        <rect x={PAD.left} y={PAD.top} width={inner} height={HEIGHT - PAD.top - PAD.bottom} fill={`url(#grid-${field})`} />
        {edge < width - PAD.right - 1 && (
          <>
            <rect className={styles.beyond} x={edge} y={PAD.top} width={width - PAD.right - edge} height={HEIGHT - PAD.top - PAD.bottom} />
            {walking && width - PAD.right - edge > 86 && <text className={styles.tick} x={width - PAD.right - 6} y={HEIGHT - PAD.bottom - 9} textAnchor="end">{width - PAD.right - edge > 124 ? "Not approved yet" : "Not approved"}</text>}
          </>
        )}
        {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}><line className={styles.major} x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} /><text className={styles.tick} x={PAD.left - 8} y={y(v) + 5} textAnchor="end">{v}</text></g>
        ))}
        {Array.from({ length: slots }, (_, i) => i + 1).filter((n) => col > 24 || n % 2 === 1).map((n) => <text key={n} className={styles.tick} x={x(n)} y={HEIGHT - 7} textAnchor="middle">{n}</text>)}
        <line className={styles.goal} x1={PAD.left} x2={width - PAD.right} y1={y(goal)} y2={y(goal)} />
        <text className={styles.goalText} x={PAD.left + 6} y={y(goal) - 6}>Goal {goal}{unit}{walking ? "" : " or less"}</text>
        {active !== null && active <= slots && <rect className={styles.column} x={x(active) - col / 2} y={PAD.top} width={col} height={HEIGHT - PAD.top - PAD.bottom} />}
        {reach && <line className={styles.forecast} x1={x(last.number)} y1={y(last.walked!)} x2={x(reach)} y2={y(goal)} />}
        {runs.filter((r) => r.length > 1).map((r) => <polyline key={r[0].number} className={styles.line} points={r.map((v) => `${x(v.number)},${y(v[field]!)}`).join(" ")} />)}
        {visits.map((v) => v[field] === null
          ? <text key={v.number} className={styles.gap} x={x(v.number)} y={y(top * 0.5)} textAnchor="middle">?</text>
          : <circle key={v.number} className={styles.dot} data-new={justSaved && v.number === visits.length} data-late={v.addedLater.includes(field)} cx={x(v.number)} cy={y(v[field]!)} r={5} />)}
        {[first, last].filter((v, i, a) => a.indexOf(v) === i).map((v) => <text key={v.number} className={styles.value} x={x(v.number)} y={y(v[field]!) - 11} textAnchor={place(v)}>{v[field]}{unit}</text>)}
        {visits.map((v) => <rect key={v.number} fill="transparent" x={x(v.number) - col / 2} y={0} width={col} height={HEIGHT} onMouseEnter={() => onActive(v.number)} />)}
      </svg>
    </figure>
  );
}
