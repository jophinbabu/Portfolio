/*
  One printed fabric per person. It runs across all 48 blinds, so a closed
  building shows the whole picture.
*/
import type { PersonId } from "./house.ts";

export const INK = "#20264d";
export const PAPER = "#fbf7ec";
const SUN = "#f2a900";
const LEAF = "#1f7a5a";
const MINT = "#8fc5a0";
const SKY = "#4fa3d1";
const BLUSH = "#f3b8b0";
const PLUM = "#5b2a4e";

type Ctx = CanvasRenderingContext2D;

/** The picture is 6 units wide and 7.52 high, like the grid of windows. */
export const MURAL = { w: 6, h: 7.52 };

function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

function closedEye(c: Ctx) {
  c.fillStyle = INK; c.fillRect(0, 0, 6, 8);
  c.lineCap = "round";
  // Brow, lid, lash line, lashes.
  c.strokeStyle = SUN; c.lineWidth = 0.52;
  c.beginPath(); c.moveTo(0.7, 1.75); c.quadraticCurveTo(3, -0.15, 5.3, 1.75); c.stroke();
  c.fillStyle = PAPER; c.beginPath(); c.moveTo(0.12, 3.85); c.quadraticCurveTo(3, 0.75, 5.88, 3.85); c.quadraticCurveTo(3, 6.35, 0.12, 3.85); c.fill();
  c.strokeStyle = BLUSH; c.lineWidth = 0.16; c.beginPath(); c.moveTo(0.85, 3.5); c.quadraticCurveTo(3, 1.75, 5.15, 3.5); c.stroke();
  const at = (t: number) => [(1 - t) ** 2 * 0.2 + 2 * t * (1 - t) * 3 + t * t * 5.8, (1 - t) ** 2 * 3.9 + 2 * t * (1 - t) * 6.4 + t * t * 3.9];
  c.strokeStyle = SUN; c.lineWidth = 0.3;
  c.beginPath(); c.moveTo(0.2, 3.9); c.quadraticCurveTo(3, 6.4, 5.8, 3.9); c.stroke();
  c.lineWidth = 0.24;
  for (let i = 0; i < 7; i++) {
    const t = 0.08 + (i * 0.84) / 6, [x, y] = at(t), a = Math.PI / 2 - (t - 0.5) * 1.25;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 1.25, y + Math.sin(a) * 1.25); c.stroke();
  }
}

function sunAndArches(c: Ctx) {
  c.fillStyle = BLUSH; c.fillRect(0, 0, 6, 8);
  [[2.7, SUN], [2.2, PAPER], [1.7, SUN], [1.15, PLUM]].forEach(([r, f]) => disc(c, 3, 2.75, r as number, f as string));
  for (let i = 0; i < 4; i++) {
    const y = 4.7 + i * 0.95;
    for (let k = -1; k < 4; k++) {
      const x = k * 2 + (i % 2 ? 1 : 0) + 1;
      [[1, i % 2 ? LEAF : PLUM], [0.76, PAPER], [0.52, i % 2 ? SUN : LEAF], [0.27, PAPER]].forEach(([r, f]) => {
        c.fillStyle = f as string; c.beginPath(); c.arc(x, y + 0.95, r as number, Math.PI, 0); c.fill();
        c.fillRect(x - (r as number), y + 0.94, 2 * (r as number), 0.03);
      });
    }
  }
}

function leaves(c: Ctx) {
  c.fillStyle = LEAF; c.fillRect(0, 0, 6, 8);
  const leaf = (x: number, y: number, a: number, s: number, f: string, vein: string) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(0.5, -0.5, 1.2, -0.42, 1.7, 0); c.bezierCurveTo(1.2, 0.42, 0.5, 0.5, 0, 0); c.fill();
    c.strokeStyle = vein; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.1, 0); c.lineTo(1.35, 0); c.stroke();
    c.restore();
  };
  [1, 3, 5].forEach((x, i) => {
    c.strokeStyle = PAPER; c.lineWidth = 0.09; c.beginPath(); c.moveTo(x, 8); c.lineTo(x, i === 1 ? 0.7 : 1.6); c.stroke();
    for (let k = 0; k < 6; k++) {
      const y = (i === 1 ? 1.5 : 2.4) + k * 1.15;
      const f = (k + i) % 3 === 0 ? MINT : PAPER;
      leaf(x, y, -0.62, 0.72, f, LEAF);
      leaf(x, y, Math.PI + 0.62, 0.72, f, LEAF);
    }
    leaf(x, i === 1 ? 1.1 : 2, -Math.PI / 2, 0.75, SUN, LEAF);
  });
  [[0.35, 0.75], [1.9, 0.4], [4.1, 0.4], [5.65, 0.75]].forEach(([x, y]) => disc(c, x, y, 0.2, SUN));
}

function boxes(c: Ctx) {
  c.fillStyle = SKY; c.fillRect(0, 0, 6, 8);
  const s = 0.75, w = s * Math.sqrt(3) / 2;
  const face = (p: number[][], f: string) => { c.fillStyle = f; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  for (let r = -1; r < 8; r++) for (let k = -1; k < 6; k++) {
    const x = k * 2 * w + (r % 2 ? w : 0), y = r * 1.5 * s;
    face([[x, y - s], [x + w, y - s / 2], [x, y], [x - w, y - s / 2]], PAPER);
    face([[x - w, y - s / 2], [x, y], [x, y + s], [x - w, y + s / 2]], SKY);
    face([[x + w, y - s / 2], [x, y], [x, y + s], [x + w, y + s / 2]], INK);
    // Packing tape on some of them.
    if ((r + k * 2) % 3 === 0) face([[x - w / 2 - 0.09, y - s * 0.75 + 0.05], [x - w / 2 + 0.09, y - s * 0.75 - 0.05], [x + w / 2 + 0.09, y - s / 4 - 0.05], [x + w / 2 - 0.09, y - s / 4 + 0.05]], SUN);
  }
}

function scales(c: Ctx) {
  c.fillStyle = PLUM; c.fillRect(0, 0, 6, 8);
  for (let r = 0; r < 13; r++) for (let k = -1; k < 5; k++) {
    const x = k * 1.5 + (r % 2 ? 0.75 : 0), y = r * 0.72;
    const ring = (r + k) % 4 === 0 ? [SUN, PLUM, SUN, PLUM] : [BLUSH, PLUM, PAPER, PLUM];
    [0.86, 0.66, 0.46, 0.24].forEach((q, i) => disc(c, x, y, q, ring[i]));
  }
}

function pipes(c: Ctx) {
  c.fillStyle = SUN; c.fillRect(0, 0, 6, 8);
  // A fixed pattern, not a random one, so the saved picture never changes.
  const turn = [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0];
  const line = (w: number, f: string) => {
    c.strokeStyle = f; c.lineWidth = w; c.lineCap = "butt";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
      const t = turn[(y * 7 + x * 5) % turn.length];
      const a = t ? [[x, y, 0], [x + 1, y + 1, Math.PI]] : [[x + 1, y, Math.PI / 2], [x, y + 1, -Math.PI / 2]];
      a.forEach(([cx, cy, s]) => { c.beginPath(); c.arc(cx, cy, 0.5, s, s + Math.PI / 2); c.stroke(); });
    }
  };
  line(0.46, INK); line(0.3, PAPER); line(0.1, SKY);
}

function files(c: Ctx) {
  c.fillStyle = PAPER; c.fillRect(0, 0, 6, 8);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) {
    const f = (x + y) % 2 ? INK : (x * 3 + y) % 5 === 0 ? SUN : MINT;
    disc(c, x * 0.5 + 0.25, y * 0.5 + 0.25, (x + y) % 2 ? 0.1 : 0.19, f);
  }
}

const PRINTS: Record<PersonId, (c: Ctx) => void> = {
  nobody: closedEye, lena: sunAndArches, priya: leaves, daniel: boxes, sara: scales, imran: pipes, amira: files,
};

/** Paints the whole picture, or a small piece of it for the buttons. */
export function paintMural(who: PersonId, unit: number, piece?: { x: number; y: number; w: number; h: number }) {
  const p = piece ?? { x: 0, y: 0, ...MURAL };
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(p.w * unit); canvas.height = Math.round(p.h * unit);
  const c = canvas.getContext("2d")!;
  c.scale(unit, unit); c.translate(-p.x, -p.y);
  PRINTS[who](c);
  return canvas;
}
