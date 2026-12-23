import type { Size } from "./lib/cup";

/** A small side view of a cup, drawn to scale in mm. */
export default function CupIcon({ size, cup, ink, box }: { size: Size; cup: string; ink: string; box?: number }) {
  const { top, bottom, height } = size, tall = box ?? height;
  const at = (y: number) => bottom + ((top - bottom) * y) / height;
  const band = (y0: number, y1: number) => `M${-at(y0) / 2} ${-y0}L${at(y0) / 2} ${-y0}L${at(y1) / 2} ${-y1}L${-at(y1) / 2} ${-y1}Z`;
  return (
    <svg viewBox={`${-top / 2 - 4} ${-tall - 4} ${top + 8} ${tall + 5}`} aria-hidden="true">
      <path d={band(0, height)} fill={cup} />
      <path d={band(height * 0.14, height * 0.36)} fill={ink} />
      <rect x={-top / 2 - 2} y={-height - 3} width={top + 4} height="6" rx="3" fill="#fff" stroke="#1c1738" strokeWidth="1.5" />
    </svg>
  );
}
