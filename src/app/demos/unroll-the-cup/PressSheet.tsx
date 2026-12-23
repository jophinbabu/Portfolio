import { BLEED, outline, type Fan, type Size } from "./lib/cup";
import type { Layout } from "./lib/nest";

/** The big printed sheet with every flat cup on it, filled with the real design. */
export default function PressSheet({ layout, fan, size, art }: { layout: Layout; fan: Fan; size: Size; art: string | null }) {
  const points = outline(fan, BLEED), { w, h } = layout.box;
  const x0 = Math.min(...points.map((p) => p.x)), y1 = Math.max(...points.map((p) => p.y));
  const path = `M${points.map((p) => `${(p.x - x0).toFixed(1)} ${(y1 - p.y).toFixed(1)}`).join("L")}Z`;
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`${layout.pieces.length} flat ${size.id} oz cups on one ${layout.width} by ${layout.height} mm sheet`}>
      <defs>
        <g id="flat-cup">
          <path d={path} fill="#fff" stroke="#1c1738" strokeOpacity=".35" strokeWidth="1" />
          {art && <image href={art} width={w} height={h} preserveAspectRatio="none" />}
        </g>
      </defs>
      <rect width={layout.width} height={layout.height} fill="#fff" />
      {layout.pieces.map((p, i) => (
        <use key={i} href="#flat-cup" transform={`translate(${p.x} ${layout.height - p.y - h})${p.flip ? ` rotate(180 ${w / 2} ${h / 2})` : ""}`} />
      ))}
    </svg>
  );
}
