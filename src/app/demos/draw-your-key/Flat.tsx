import { CUTS, cutAt, edge, handle, LENGTH, LOCK, LOW, TIP } from "./lib/shape";
import type { Point } from "./lib/drawing";

/** The same key without 3D, for browsers that have no WebGL2. */
export default function Flat({ points, depths, off, cut, w, h }: { points: Point[]; depths: number[]; off: number | null; cut: boolean; w: number; h: number }) {
  const d = (x: number[], y: number[]) => x.map((v, i) => `${i && !points[i]?.start ? "L" : "M"}${v.toFixed(2)} ${y[i].toFixed(2)}`).join("");
  if (!cut) return <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><path d={d(points.map((p) => p.x), points.map((p) => p.y))} fill="none" stroke="#4b1f5c" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  const b = points.length > 1 ? handle(points.map((p) => p.x), points.map((p) => -p.y)) : { x: [], y: [] }, top: string[] = []; for (let x = 0; x <= LENGTH; x += 0.05) top.push(`${x.toFixed(2)} ${(-edge(x, depths)).toFixed(3)}`); const last = cutAt(CUTS - 1), foot = -edge(last, depths);
  return (
    <svg viewBox="-4.4 -3.4 12 6" width={w} height={h} aria-hidden="true">
      <path d={d(b.x, b.y.map((v) => -v))} fill="none" stroke="#4b1f5c" strokeWidth=".2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="-.55" y="-.7" width=".6" height="1.4" rx=".1" fill="#1767b3" /><path d={`M0 ${-LOW} L${TIP} ${-LOW} L${top[top.length - 1]} L${[...top].reverse().join(" L")} Z`} fill="#3b3a9c" />
      {off !== null && <><rect x={LOCK.x0} y={-LOCK.high} width={LOCK.x1 - LOCK.x0} height={LOCK.high - LOCK.low} rx=".1" fill="#fff" fillOpacity=".25" stroke="#15191d" strokeWidth=".03" /><path d={`M${LOCK.x0} ${-LOCK.core} H${LOCK.x1}`} stroke="#15191d" strokeWidth=".03" strokeDasharray=".1 .08" /><rect x={last - 0.12} y={-LOCK.core - off} width=".24" height={Math.max(0.05, foot + LOCK.core + off)} fill="#1767b3" /><rect x={last - 0.12} y={-LOCK.core - off - 0.55} width=".24" height=".5" fill="#a4502a" /></>}
    </svg>
  );
}
