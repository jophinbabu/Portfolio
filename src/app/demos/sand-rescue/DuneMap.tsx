"use client";

import { MAP, type Point } from "./lib/rescue.ts";
import styles from "./rescue.module.css";

export interface Flag { id: string; at: Point; label: string; kind: "driver" | "crew" | "idle" }

interface Props {
  flags: Flag[];
  /** Lines from a crew to the driver they are going to. */
  routes?: [Point, Point][];
  centre?: Point;
  /** Width of the visible area in km. */
  span?: number;
  ratio: number;
  onPick?: (p: Point) => void;
  label: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The sample desert, with a whip flag at each car, like the ones drivers fly in the dunes. */
export default function DuneMap({ flags, routes = [], centre, span = MAP.width, ratio, onPick, label }: Props) {
  const width = Math.min(span, MAP.width, MAP.height * ratio);
  const height = width / ratio;
  const left = clamp((centre?.x ?? MAP.width / 2) - width / 2, 0, MAP.width - width);
  const top = clamp((centre?.y ?? MAP.height / 2) - height / 2, 0, MAP.height - height);
  const px = (p: Point) => ({ x: ((p.x - left) / width) * 100, y: ((p.y - top) / height) * 100 });
  const inside = flags.filter((f) => f.at.x > left - 0.2 && f.at.x < left + width + 0.2 && f.at.y > top - 0.2 && f.at.y < top + height + 0.2);

  const pick = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPick?.({
      x: clamp(left + ((e.clientX - box.left) / box.width) * width, 0.4, MAP.width - 0.4),
      y: clamp(top + ((e.clientY - box.top) / box.height) * height, 0.5, MAP.height - 0.4),
    });
  };

  return (
    <div className={styles.map} style={{ aspectRatio: ratio }} role="img" aria-label={label} onClick={onPick && pick} data-pick={Boolean(onPick)}>
      <div
        className={styles.sand}
        style={{ width: `${(MAP.width / width) * 100}%`, height: `${(MAP.height / height) * 100}%`, left: `${(-left / width) * 100}%`, top: `${(-top / height) * 100}%` }}
      />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {routes.map(([a, b], i) => {
          const from = px(a), to = px(b);
          return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {inside.map((f) => {
        const p = px(f.at);
        return (
          <span key={f.id} className={styles.flag} data-kind={f.kind} data-side={p.x > 82 ? "left" : "right"} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <b>{f.label}</b>
          </span>
        );
      })}
    </div>
  );
}
