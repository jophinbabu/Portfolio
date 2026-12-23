import { BLEED, toStrip, type Fan } from "./cup.ts";
import { printBox } from "./pdf.ts";

/** Draws the cup design on a straight strip, then bends it onto the flat fan when a print file is needed. */
export type Pattern = "sadu" | "moons" | "scales" | "lines" | "plain";
export type Face = "poster" | "pen" | "clean";
/** `tone` is the average colour of the logo. `one` prints it in the print colour instead of its own. */
export type Logo = { image: HTMLCanvasElement; cleaned: boolean; tone: string; one: boolean };
export type Design = { en: string; ar: string; cup: string; ink: string; pattern: Pattern; face: Face; logo: Logo | null };

export const PATTERNS: { id: Pattern; name: string }[] = [
  { id: "sadu", name: "Sadu" }, { id: "moons", name: "Moons" }, { id: "scales", name: "Feathers" }, { id: "lines", name: "Lines" }, { id: "plain", name: "Plain" },
];
export const FACES: { id: Face; name: string; font: string; weight: number }[] = [
  { id: "poster", name: "Poster", font: "Lalezar", weight: 400 },
  { id: "pen", name: "Reed pen", font: "Aref Ruqaa", weight: 700 },
  { id: "clean", name: "Clean", font: "Readex Pro Variable", weight: 600 },
];
const fontOf = (face: Face, px: number) => { const f = FACES.find((x) => x.id === face)!; return `${f.weight} ${px}px "${f.font}", system-ui, sans-serif`; };

/** Loads the letters that the design needs before it is drawn. */
export const loadFonts = (d: Design) => Promise.all([d.en || "A", d.ar || "ا"].map((t) => document.fonts.load(fontOf(d.face, 40), t))).then(() => undefined, () => undefined);

type Ctx = CanvasRenderingContext2D;
type Line = { text: string; size: number; width: number; up: number; tall: number };

/** Real height and width of a text at 1 mm font size, from the letters themselves. */
function measure(ctx: Ctx, face: Face, text: string) {
  ctx.font = fontOf(face, 100);
  const m = ctx.measureText(text);
  return { width: m.width / 100, up: m.actualBoundingBoxAscent / 100, tall: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100 };
}

const GAP = 0.2;
const set = (ctx: Ctx, face: Face, lines: string[], w: number, h: number): Line[] => {
  const m = lines.map((t) => measure(ctx, face, t));
  const size = Math.min(w / Math.max(...m.map((x) => x.width)), h / (m.reduce((n, x) => n + x.tall, 0) + GAP * (lines.length - 1)));
  return lines.map((text, i) => ({ text, size, width: m[i].width * size, up: m[i].up * size, tall: m[i].tall * size }));
};

/** The biggest lettering that fits a box, on one line or, if that is clearly bigger, on two. */
function fit(ctx: Ctx, face: Face, text: string, w: number, h: number, most = 2): Line[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  let best = set(ctx, face, [words.join(" ")], w, h);
  for (let i = 1; i < words.length && most > 1; i++) {
    const two = set(ctx, face, [words.slice(0, i).join(" "), words.slice(i).join(" ")], w, h);
    if (two[0].size > best[0].size * 1.12) best = two;
  }
  return best;
}

export type Facts = { smallest: number | null; seamGap: number; repeats: number; logo: { px: number; mm: number; cleaned: boolean; tone: string } | null };

const RATIO: Record<Pattern, number> = { sadu: 0.62, moons: 0.95, scales: 0.8, lines: 0.22, plain: 1 };

function motif(ctx: Ctx, p: Pattern, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  if (p === "sadu") {
    const t = h * 0.2, m = y + h / 2, d = h * 0.24;
    ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w / 2, y + t); ctx.closePath();
    ctx.moveTo(x, y + h); ctx.lineTo(x + w / 2, y + h - t); ctx.lineTo(x + w, y + h); ctx.closePath();
    ctx.moveTo(x + w / 2, m - d); ctx.lineTo(x + w * 0.94, m); ctx.lineTo(x + w / 2, m + d); ctx.lineTo(x + w * 0.06, m); ctx.closePath();
    ctx.moveTo(x + w / 2, m - d * 0.45); ctx.lineTo(x + w * 0.3, m); ctx.lineTo(x + w / 2, m + d * 0.45); ctx.lineTo(x + w * 0.7, m); ctx.closePath();
    ctx.fill("evenodd");
  } else if (p === "moons") {
    const r = h * 0.3, cx = x + w * 0.36, cy = y + h * 0.5;
    ctx.arc(cx, cy, r, Math.PI * 0.28, Math.PI * 1.72);
    ctx.arc(cx + r * 0.52, cy, r * 0.8, Math.PI * 1.62, Math.PI * 0.38, true);
    ctx.closePath();
    ctx.moveTo(x + w * 0.86 + h * 0.05, y + h * 0.24); ctx.arc(x + w * 0.86, y + h * 0.24, h * 0.05, 0, 7);
    ctx.moveTo(x + w * 0.86 + h * 0.05, y + h * 0.76); ctx.arc(x + w * 0.86, y + h * 0.76, h * 0.05, 0, 7);
    ctx.fill();
  } else if (p === "scales") {
    ctx.lineWidth = h * 0.045;
    for (let row = 0; row < 3; row++) {
      const cy = y + (h / 3) * row + h * 0.02;
      for (const off of row % 2 ? [0, 1] : [0.5]) {
        ctx.moveTo(x + w * off + w / 2, cy); ctx.arc(x + w * off, cy, w / 2, 0, Math.PI);
        ctx.moveTo(x + w * off + w / 4.5, cy); ctx.arc(x + w * off, cy, w / 4.5, 0, Math.PI);
      }
    }
    ctx.stroke();
  } else if (p === "lines") {
    ctx.rect(x + w * 0.28, y, w * 0.44, h);
    ctx.fill();
  }
}

function tint(image: HTMLCanvasElement, colour: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = image.width; c.height = image.height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = "source-in"; ctx.fillStyle = colour; ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Draws the strip in mm. `only` paints just the ink in white, which marks where foil goes. */
export function drawStrip(ctx: Ctx, f: Fan, d: Design, only = false): Facts {
  const W = f.stripW, H = f.stripH;
  ctx.fillStyle = only ? "#000" : d.cup;
  ctx.fillRect(-1, -1, W + 2, H + 2);
  const ink = only ? "#fff" : d.ink;
  ctx.fillStyle = ink; ctx.strokeStyle = ink;

  const bandH = H * 0.23, bandY = H * 0.7;
  let repeats = 0;
  if (d.pattern !== "plain") {
    repeats = Math.round(W / (bandH * RATIO[d.pattern]));
    if (d.pattern === "scales" || d.pattern === "lines") { ctx.save(); ctx.beginPath(); ctx.rect(-1, bandY, W + 2, bandH); ctx.clip(); }
    for (let i = 0; i < repeats; i++) motif(ctx, d.pattern, (i * W) / repeats, bandY, W / repeats, bandH);
    if (d.pattern === "scales" || d.pattern === "lines") ctx.restore();
    ctx.fillRect(-1, bandY - H * 0.022, W + 2, H * 0.008);
    ctx.fillRect(-1, bandY + bandH + H * 0.014, W + 2, H * 0.008);
  }
  ctx.fillRect(-1, H * 0.045, W + 2, H * 0.012);

  // The name goes on twice, half a turn apart. One side leads with English, the other with Arabic.
  const boxW = W * 0.285, top = H * 0.115, bottom = d.pattern === "plain" ? H * 0.9 : H * 0.635;
  const facts: Facts = { smallest: null, seamGap: W / 4 - boxW / 2, repeats, logo: null };
  let widest = 0;
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  const sides: [string, string][] = d.en && d.ar ? [[d.en, d.ar], [d.ar, d.en]] : [[d.en || d.ar, ""], [d.en || d.ar, ""]];
  sides.forEach(([main, small], i) => {
    const cx = W * (0.25 + 0.5 * i);
    let y = top, room = bottom - top;
    if (d.logo) {
      const k = Math.min((boxW * 0.8) / d.logo.image.width, (room * (main ? 0.44 : 1)) / d.logo.image.height);
      const w = d.logo.image.width * k, h = d.logo.image.height * k;
      if (d.logo.one) ctx.drawImage(tint(d.logo.image, ink), cx - w / 2, y, w, h);
      else if (!only) ctx.drawImage(d.logo.image, cx - w / 2, y, w, h);
      facts.logo = { px: d.logo.image.width, mm: w, cleaned: d.logo.cleaned, tone: d.logo.one ? d.ink : d.logo.tone };
      widest = Math.max(widest, w);
      y += h + room * 0.05; room -= h + room * 0.05;
    }
    const lines = fit(ctx, d.face, main, boxW, small ? room * 0.62 : room * 0.8);
    const under = fit(ctx, d.face, small, boxW * 0.85, room * (d.logo ? 0.24 : 0.17), 1);
    const all = [...lines, ...under];
    const space = (l: Line, i: number) => (i ? (i < lines.length ? GAP * l.size : room * 0.09) : 0);
    let at = y + (room - all.reduce((n, l, i) => n + l.tall + space(l, i), 0)) / 2;
    all.forEach((l, k) => {
      at += space(l, k);
      // Letters are drawn at 100 px and scaled, because browsers round very small font sizes.
      ctx.save(); ctx.translate(cx, at + l.up); ctx.scale(l.size / 100, l.size / 100);
      ctx.font = fontOf(d.face, 100); ctx.direction = /[\u0600-\u06ff]/.test(l.text) ? "rtl" : "ltr";
      ctx.fillText(l.text, 0, 0); ctx.restore();
      at += l.tall;
      facts.smallest = Math.min(facts.smallest ?? Infinity, l.tall);
      widest = Math.max(widest, l.width);
    });
  });
  facts.seamGap = W / 4 - widest / 2;
  return facts;
}

/** A canvas with the strip at a given sharpness. */
export function strip(f: Fan, d: Design, pxPerMm: number, only = false): { canvas: HTMLCanvasElement; facts: Facts } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(f.stripW * pxPerMm); canvas.height = Math.round(f.stripH * pxPerMm);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / f.stripW, canvas.height / f.stripH);
  return { canvas, facts: drawStrip(ctx, f, d, only) };
}

/** Bends the strip onto the flat fan, pixel by pixel. `bleed` adds the extra print that is cut away. The glue strip stays white. */
export function bend(f: Fan, from: HTMLCanvasElement, pxPerMm: number, bleed: boolean): HTMLCanvasElement {
  const box = printBox(f);
  const out = document.createElement("canvas");
  out.width = Math.round(box.w * pxPerMm); out.height = Math.round(box.h * pxPerMm);
  const ctx = out.getContext("2d")!;
  const src = from.getContext("2d")!.getImageData(0, 0, from.width, from.height);
  const dst = ctx.createImageData(out.width, out.height);
  const kx = from.width / f.stripW, ky = from.height / f.stripH;
  const slack = bleed ? BLEED + 0.5 : 0;
  for (let j = 0; j < out.height; j++) {
    const y = box.y0 + box.h - (j + 0.5) / pxPerMm;
    for (let i = 0; i < out.width; i++) {
      const p = toStrip(f, { x: box.x0 + (i + 0.5) / pxPerMm, y });
      if (p.x < -slack * 1.3 || p.x > f.stripW + slack * 1.3 || p.y < -slack || p.y > f.stripH + slack * 1.3) continue;
      // Past the seam the print continues with the other end, so the pattern still meets if the cut is a little off.
      const u = (((p.x % f.stripW) + f.stripW) % f.stripW) * kx - 0.5, v = Math.min(Math.max(p.y * ky - 0.5, 0), from.height - 1.001);
      const x0 = Math.max(0, Math.min(Math.floor(u), from.width - 2)), y0 = Math.floor(v), a = Math.min(Math.max(u - x0, 0), 1), b = v - y0;
      const s = (y0 * from.width + x0) * 4, t = s + from.width * 4, o = (j * out.width + i) * 4;
      for (let c = 0; c < 3; c++) dst.data[o + c] = (src.data[s + c] * (1 - a) + src.data[s + 4 + c] * a) * (1 - b) + (src.data[t + c] * (1 - a) + src.data[t + 4 + c] * a) * b;
      dst.data[o + 3] = 255;
    }
  }
  ctx.putImageData(dst, 0, 0);
  return out;
}

/** Reads a logo in the browser. If it sits on a white box, the white becomes clear. */
export async function readLogo(file: File): Promise<Logo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const vector = /svg/.test(file.type), w = img.naturalWidth || 600, h = img.naturalHeight || 600;
    const k = vector ? 1600 / Math.max(w, h) : Math.min(1, 3000 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height), p = data.data;
    const corner = (x: number, y: number) => { const i = (y * canvas.width + x) * 4; return p[i + 3] > 250 && Math.min(p[i], p[i + 1], p[i + 2]) > 243; };
    const boxed = corner(0, 0) && corner(canvas.width - 1, 0) && corner(0, canvas.height - 1) && corner(canvas.width - 1, canvas.height - 1);
    if (boxed) {
      for (let i = 0; i < p.length; i += 4) {
        const low = Math.min(p[i], p[i + 1], p[i + 2]);
        if (low > 215) p[i + 3] = Math.round(p[i + 3] * Math.max(0, (245 - low) / 30));
      }
      ctx.putImageData(data, 0, 0);
    }
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; sum[0] += p[i] * a; sum[1] += p[i + 1] * a; sum[2] += p[i + 2] * a; sum[3] += a; }
    const tone = `#${[0, 1, 2].map((c) => Math.round(sum[c] / (sum[3] || 1)).toString(16).padStart(2, "0")).join("")}`;
    return { image: canvas, cleaned: boxed, tone, one: false };
  } finally {
    URL.revokeObjectURL(url);
  }
}
