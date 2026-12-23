import { BLEED, type Fan } from "./cup.ts";

/** Writes a one-page PDF at real size: the artwork as an image, clipped to the bleed, with the cut line in its own spot colour. */
const PT = 72 / 25.4;
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();
export const PAGE_MARGIN = 14;
export const FOOTER = 12;

export type Box = { x0: number; y0: number; w: number; h: number };
/** Box around the bleed and the glue strip, in fan coordinates with y up. */
export function printBox(f: Fan): Box {
  const right = f.angle / 2 + f.glue;
  const x0 = -(f.outer + BLEED) * Math.sin(f.angle / 2 + BLEED / f.inner);
  const x1 = (f.outer + BLEED) * Math.sin(right + BLEED / f.inner);
  const y0 = (f.inner - BLEED) * Math.cos(right + BLEED / f.inner);
  return { x0, y0, w: x1 - x0, h: f.outer + BLEED - y0 };
}
export const pageSize = (b: Box) => ({ w: b.w + 2 * PAGE_MARGIN, h: b.h + 2 * PAGE_MARGIN + FOOTER });

type Pen = (x: number, y: number) => string;
/** An arc around the fan centre as Bezier curves. The angle is measured from straight up. */
function arc(pen: Pen, r: number, from: number, to: number): string {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 12)));
  const d = (to - from) / steps, k = (4 / 3) * Math.tan(d / 4);
  let out = "";
  for (let i = 0; i < steps; i++) {
    const a = from + i * d, b = a + d;
    out += `${pen(r * (Math.sin(a) + k * Math.cos(a)), r * (Math.cos(a) - k * Math.sin(a)))} ${pen(r * (Math.sin(b) - k * Math.cos(b)), r * (Math.cos(b) + k * Math.sin(b)))} ${pen(r * Math.sin(b), r * Math.cos(b))} c\n`;
  }
  return out;
}
function piece(pen: Pen, inner: number, outer: number, left: number, right: number): string {
  const at = (r: number, a: number) => pen(r * Math.sin(a), r * Math.cos(a));
  return `${at(outer, left)} m\n${arc(pen, outer, left, right)}${at(inner, right)} l\n${arc(pen, inner, right, left)}h\n`;
}

export function pdf(f: Fan, jpeg: Uint8Array, px: { w: number; h: number }, notes: string[]): Uint8Array {
  const box = printBox(f), page = pageSize(box);
  const pen: Pen = (x, y) => `${n((x - box.x0 + PAGE_MARGIN) * PT)} ${n((y - box.y0 + PAGE_MARGIN + FOOTER) * PT)}`;
  const half = f.angle / 2, slack = BLEED / f.inner;
  const text = notes.map((t, i) => `BT /F1 8 Tf ${n(PAGE_MARGIN * PT)} ${n((PAGE_MARGIN + 3 - i * 4) * PT)} Td (${t.replace(/[^\x20-\x7e]/g, "").replace(/[\\()]/g, "\\$&")}) Tj ET\n`).join("");
  const content =
    `q\n${piece(pen, f.inner - BLEED, f.outer + BLEED, -half - slack, half + slack)}W n\n` +
    `${n(box.w * PT)} 0 0 ${n(box.h * PT)} ${pen(box.x0, box.y0)} cm\n/Art Do\nQ\n` +
    `/Cut CS 1 SCN 0.5 w\n${piece(pen, f.inner, f.outer, -half, half + f.glue)}S\n` +
    `[3 2] 0 d ${pen(f.inner * Math.sin(half), f.inner * Math.cos(half))} m ${pen(f.outer * Math.sin(half), f.outer * Math.cos(half))} l S\n[] 0 d 0 g\n${text}`;

  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const put = (d: string | Uint8Array) => { const b = typeof d === "string" ? enc.encode(d) : d; parts.push(b); length += b.length; };
  const object = (id: number, body: () => void) => { offsets[id] = length; put(`${id} 0 obj\n`); body(); put("\nendobj\n"); };
  put("%PDF-1.4\n");
  object(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
  object(2, () => put("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  object(3, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(page.w * PT)} ${n(page.h * PT)}] /Contents 4 0 R /Resources << /XObject << /Art 5 0 R >> /Font << /F1 6 0 R >> /ColorSpace << /Cut 7 0 R >> >> >>`));
  object(4, () => put(`<< /Length ${enc.encode(content).length} >>\nstream\n${content}\nendstream`));
  object(5, () => { put(`<< /Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); put(jpeg); put("\nendstream"); });
  object(6, () => put("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"));
  object(7, () => put("[ /Separation /CutContour /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 1 0 0] /N 1 >> ]"));
  const start = length;
  put(`xref\n0 8\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
