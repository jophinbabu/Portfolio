"use client";

import { useRef, useState } from "react";
import { inZone, type Finding, type Span, type Zone } from "./lib/rule";
import { sampleAt } from "./lib/scene";
import type { Piece, Sample } from "./lib/trip";
import styles from "./dots.module.css";

const W = 1120, H = 330, L = 46, R = 14, T = 18, B = 34;
type Props = { raw: Sample[]; line: Piece[]; finding: Finding; zone: Zone; limit: number; kept: number[]; extra: Set<number>; shown: boolean; onPoint: (t: number | null) => void };

export default function SideView({ raw, line, finding, zone, limit, kept, extra, shown, onPoint }: Props) {
  const [t, setT] = useState<number | null>(null);
  const plot = useRef<SVGSVGElement>(null);
  const end = raw[raw.length - 1].t, high = Math.max(80, Math.ceil((Math.max(...raw.map((s) => s.v)) + 6) / 20) * 20);
  const x = (s: number) => L + (s / end) * (W - L - R), y = (v: number) => T + (1 - Math.min(high, Math.max(0, v)) / high) * (H - T - B);
  const maybe = inZone(line, zone, 1), sure = inZone(line, zone, -1);
  const band = (p: Piece, [from, to]: Span) => {
    const at = (s: number) => p.a.v + ((p.b.v - p.a.v) * (s - p.a.t)) / (p.b.t - p.a.t || 1), m = Math.max(0.5, p.margin.kmh);
    return `M${x(from)} ${y(at(from) + m)}L${x(to)} ${y(at(to) + m)}L${x(to)} ${y(at(to) - m)}L${x(from)} ${y(at(from) - m)}Z`;
  };
  const cut = (spans: Span[]) => line.flatMap((p) => spans.flatMap(([a, b]) => { const s: Span = [Math.max(a, p.a.t), Math.min(b, p.b.t)]; return s[1] > s[0] ? [band(p, s)] : []; })).join("");
  const whole = line.map((p) => band(p, [p.a.t, p.b.t])).join("");
  const point = (e: React.PointerEvent) => {
    const box = plot.current!.getBoundingClientRect(), s = (((e.clientX - box.left) / box.width) * W - L) / (W - L - R) * end;
    const next = Math.min(end, Math.max(0, s)); setT(next); onPoint(next);
  };
  const leave = () => { setT(null); onPoint(null); };
  const here = t === null ? null : sampleAt(line, t), has = (spans: Span[]) => t !== null && spans.some(([a, b]) => t >= a && t <= b);
  const say = here && `Second ${t!.toFixed(0)}: ${here.margin.kmh ? `${Math.max(0, here.at.v - here.margin.kmh).toFixed(0)} to ${(here.at.v + here.margin.kmh).toFixed(0)}` : here.at.v.toFixed(0)} km/h, ${has(sure) ? "in the zone" : has(maybe) ? "maybe in the zone" : "outside the zone"}`;

  return (
    <section className={styles.side} aria-labelledby="side">
      <div className={styles.sideHead}>
        <h2 id="side">The same drive from the side</h2>
        <p>{say ?? "Move along the chart and the van follows."}</p>
      </div>
      <div className={styles.scroll}>
        <svg ref={plot} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Speed over ${Math.round(end)} seconds. The limit in the zone is ${limit} km/h.`} onPointerMove={point} onPointerDown={point} onPointerLeave={leave}>
          {[0, 20, 40, 60, 80, 100].filter((v) => v <= high).map((v) => <g key={v}><path className={styles.grid} d={`M${L} ${y(v)}H${W - R}`} /><text x={L - 8} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
          {[0, 10, 20, 30, 40, 50, 60, 70, 80].filter((s) => s <= end - 3).map((s) => <text key={s} x={x(s)} y={H - 10} textAnchor={s ? "middle" : "start"}>{s ? s : "0 seconds"}</text>)}
          {maybe.map(([a, b]) => <rect key={`m${a}`} className={styles.zoneMaybe} x={x(a)} width={x(b) - x(a)} y={y(high)} height={y(limit) - y(high)} />)}
          {sure.map(([a, b]) => <rect key={`s${a}`} className={styles.zoneSure} x={x(a)} width={x(b) - x(a)} y={y(high)} height={y(limit) - y(high)} />)}
          {maybe.map(([a, b]) => <path key={`l${a}`} className={styles.limit} d={`M${x(a)} ${y(limit)}H${x(b)}`} />)}
          {maybe[0] && <text className={styles.limitText} x={x(maybe[0][0]) + 8} y={y(high) + 18}>Over {limit} in the zone</text>}
          <path className={styles.band} d={whole} />
          <path className={styles.bandDoubt} d={cut(finding.maybe)} />
          <path className={styles.bandProof} d={cut(finding.sure)} />
          {shown && <path className={styles.real} d={`M${raw.map((s) => `${x(s.t)} ${y(s.v)}`).join("L")}`} />}
          {t !== null && <path className={styles.cursor} d={`M${x(t)} ${T}V${H - B}`} />}
          {kept.map((k) => <circle key={k} className={styles.dot} cx={x(raw[k].t)} cy={y(raw[k].v)} r={5} />)}
          {[...extra].map((k) => <circle key={k} className={styles.dotMore} cx={x(raw[k].t)} cy={y(raw[k].v)} r={5} />)}
        </svg>
      </div>
    </section>
  );
}
