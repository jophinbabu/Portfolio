"use client";

import { useMemo, useRef, useState } from "react";
import type { Engine } from "./lib/engine";
import { GOODS, LENGTH, oneIn, time } from "./lib/store";
import styles from "./shelf.module.css";

const W = 760, H = 380, L = 56, R = 16, T = 20, B = 36, SUNSET = [24, 62];

export default function Clocks({ engine }: { engine: Engine | null }) {
  const [others, setOthers] = useState(90);
  const [at, setAt] = useState<number | null>(null);
  const plot = useRef<SVGSVGElement>(null);
  const lines = useMemo(() => engine?.clocks(1) ?? null, [engine]);
  const one = oneIn(0), chance = (1 - 1 / one) ** others;
  const high = 2000, x = (m: number) => L + (m / LENGTH) * (W - L - R), y = (v: number) => T + (1 - v / high) * (H - T - B);
  const path = (v: number[]) => `M${v.map((s, i) => `${x(i * 5).toFixed(1)} ${y(s).toFixed(1)}`).join("L")}`;
  const point = (e: React.PointerEvent) => { const b = plot.current!.getBoundingClientRect(); setAt(Math.min(LENGTH / 5, Math.max(0, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * (LENGTH / 5))))); };
  const waits = lines ? Math.round(lines[0][13] - lines[0][5]) : 0, real = lines ? Math.round(lines[1][12] - lines[1][5]) : 0;

  return (
    <section className={styles.clocks} aria-labelledby="clocks">
      <div className={styles.why}>
        <h2 id="clocks">Count sales, not minutes</h2>
        <p>{GOODS[0].name} is usually 1 in every {one} things this store sells. How strange is it when the store keeps selling, but no {GOODS[0].name.toLowerCase()}?</p>
        <label className={styles.dial}>
          <span>Other sales since the last {GOODS[0].name.toLowerCase()} <output>{others}</output></span>
          <input type="range" min={0} max={200} step={5} value={others} onChange={(e) => setOthers(+e.target.value)} />
        </label>
        <p className={styles.odds}>{chance > 0.5 ? "Not strange at all" : `A 1 in ${Math.round(1 / chance).toLocaleString("en")} chance`}<span>{chance > 0.5 ? "This happens all the time." : "if nothing is wrong with it."}</span></p>
        <p>The engine also learns during the evening. If someone looks and the item is fine, it expects fewer sales of it tonight.</p>
      </div>
      <figure className={styles.chart}>
        <figcaption>
          <h3>Sales so far on a Ramadan evening</h3>
          <p>{at !== null && lines ? `${time(at * 5)}: the forecast expects ${Math.round(lines[0][at]).toLocaleString("en")}, the store sold ${Math.round(lines[1][at]).toLocaleString("en")}` : "Point at the chart to read it."}</p>
        </figcaption>
        <svg ref={plot} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Two lines. The forecast rises all evening. The real sales stand still between 18:24 and 19:02." onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
          <rect className={styles.sunset} x={x(SUNSET[0])} width={x(SUNSET[1]) - x(SUNSET[0])} y={T} height={H - T - B} />
          {[0, 500, 1000, 1500, 2000].map((v) => <g key={v}><path className={styles.grid} d={`M${L} ${y(v)}H${W - R}`} /><text x={L - 8} y={y(v) + 5} textAnchor="end">{v.toLocaleString("en")}</text></g>)}
          {[0, 60, 120, 180, 240, 300, 360].map((m) => <text key={m} x={x(m)} y={H - 10} textAnchor={m === 0 ? "start" : m === 360 ? "end" : "middle"}>{m === 360 ? "00:00" : time(m)}</text>)}
          {lines && <><path className={styles.minuteLine} d={path(lines[0])} /><path className={styles.saleLine} d={path(lines[1])} /></>}
          <text className={styles.minuteText} x={x(148)} y={y(1010)} textAnchor="end">Forecast by the minute</text>
          <text className={styles.saleText} x={x(216)} y={y(690)}>Real sales</text>
          <text className={styles.sunText} x={x(SUNSET[0]) + 6} y={T + 18}>Sunset</text>
          {at !== null && lines && <g><path className={styles.cursor} d={`M${x(at * 5)} ${T}V${H - B}`} /><circle className={styles.minuteDot} cx={x(at * 5)} cy={y(lines[0][at])} r={5} /><circle className={styles.saleDot} cx={x(at * 5)} cy={y(lines[1][at])} r={5} /></g>}
        </svg>
        <p>In this example everyone stops ordering at sunset to break the fast. A watch that counts minutes expects about {waits} sales in that time and hears almost none, so good items start to look broken. A watch that counts sales hears {real} and waits. Nobody had to tell it about Ramadan.</p>
      </figure>
    </section>
  );
}
