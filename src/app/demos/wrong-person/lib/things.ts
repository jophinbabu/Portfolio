/* What stands in the rooms: six kinds of record, then four pieces of furniture. */

const INK = "#20264d", PAPER = "#fffdf6", SUN = "#f2a900", LEAF = "#1f7a5a", PLUM = "#5b2a4e", WOOD = "#a9713f", SKY = "#4fa3d1";
type Ctx = CanvasRenderingContext2D;

const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c: Ctx, p: number[], f: string, w: number) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const dot = (c: Ctx, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

function table(c: Ctx) {
  line(c, [30, 78, 26, 99], INK, 2.6); line(c, [70, 78, 74, 99], INK, 2.6);
  box(c, 14, 73, 72, 6, 3, WOOD);
}

const DRAW: ((c: Ctx) => void)[] = [
  // Deed: a sheet with a seal and a ribbon.
  (c) => { table(c); box(c, 27, 16, 46, 58, 2, PAPER); for (let i = 0; i < 4; i++) line(c, [34, 27 + i * 8, i === 3 ? 52 : 66, 27 + i * 8], INK, 2.4); c.fillStyle = SUN; c.beginPath(); c.moveTo(55, 60); c.lineTo(51, 73); c.lineTo(58, 69); c.lineTo(65, 73); c.lineTo(61, 60); c.fill(); dot(c, 58, 57, 8, SUN); dot(c, 58, 57, 4, PAPER); },
  // Passport: a closed booklet with a photo page behind it.
  (c) => { table(c); c.save(); c.translate(56, 44); c.rotate(0.16); box(c, -20, -28, 42, 56, 3, PAPER); dot(c, 10, -10, 7, SKY); box(c, 1, 0, 18, 9, 4, SKY); c.restore(); c.save(); c.translate(44, 45); c.rotate(-0.07); box(c, -21, -28, 42, 56, 4, PLUM); dot(c, 0, -4, 11, SUN); dot(c, 0, -4, 7.5, PLUM); line(c, [-11, 15, 11, 15], SUN, 3); line(c, [-7, 21, 7, 21], SUN, 3); c.restore(); },
  // Contract: two sheets, a signature and a pen.
  (c) => { table(c); c.save(); c.translate(54, 45); c.rotate(0.1); box(c, -23, -29, 46, 58, 2, "#dfe6ea"); c.restore(); box(c, 25, 15, 46, 59, 2, PAPER); for (let i = 0; i < 4; i++) line(c, [32, 26 + i * 7, 64, 26 + i * 7], "#8b90a8", 2.2); line(c, [32, 63, 37, 57, 40, 65, 45, 58, 49, 63], INK, 2.6); line(c, [58, 66, 80, 38], LEAF, 5); line(c, [55, 70, 58, 66], INK, 3); },
  // Rent: a note and coins.
  (c) => { table(c); box(c, 18, 44, 48, 29, 3, LEAF); box(c, 22, 48, 40, 21, 2, "#8fc5a0"); dot(c, 42, 58.5, 7, LEAF); for (let i = 0; i < 6; i++) { box(c, 60, 66 - i * 7, 24, 7, 3, i % 2 ? SUN : "#d18f00"); } for (let i = 0; i < 3; i++) box(c, 40, 66 - i * 7, 22, 7, 3, i % 2 ? SUN : "#d18f00"); },
  // Repairs: an air conditioner on the wall, and a wrench under it.
  (c) => { box(c, 14, 14, 72, 25, 5, PAPER); line(c, [21, 33, 79, 33], INK, 2.6); dot(c, 77, 22, 2.6, SUN); line(c, [30, 44, 27, 52], SKY, 3); line(c, [48, 44, 45, 54], SKY, 3); line(c, [66, 44, 63, 52], SKY, 3); table(c); line(c, [36, 67, 66, 67], INK, 7); dot(c, 69, 67, 7.5, INK); c.fillStyle = WOOD; c.save(); c.globalCompositeOperation = "destination-out"; c.fillRect(69, 63.5, 10, 7); c.restore(); },
  // Messages: a phone with two speech bubbles.
  (c) => { table(c); box(c, 37, 28, 26, 46, 4, INK); box(c, 40, 33, 20, 34, 1, "#cfe5f2"); box(c, 9, 10, 40, 22, 8, PAPER); c.fillStyle = PAPER; c.beginPath(); c.moveTo(32, 30); c.lineTo(42, 40); c.lineTo(44, 28); c.fill(); line(c, [17, 18, 41, 18], INK, 2.6); line(c, [17, 24, 33, 24], INK, 2.6); box(c, 58, 36, 33, 18, 7, SUN); c.fillStyle = SUN; c.beginPath(); c.moveTo(66, 51); c.lineTo(58, 60); c.lineTo(76, 52); c.fill(); line(c, [65, 45, 84, 45], INK, 2.6); },
  // Furniture.
  (c) => { line(c, [50, 99, 50, 34], INK, 2.6); line(c, [36, 99, 64, 99], INK, 3.4); c.fillStyle = "#ffe2a0"; c.beginPath(); c.moveTo(38, 14); c.lineTo(62, 14); c.lineTo(72, 40); c.lineTo(28, 40); c.fill(); },
  (c) => { box(c, 36, 78, 28, 21, 3, "#c9714d"); for (const [x, y] of [[50, 24], [28, 34], [72, 34], [20, 54], [80, 54]]) { c.strokeStyle = LEAF; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.moveTo(50, 80); c.quadraticCurveTo(50, y + 10, x, y); c.stroke(); } },
  (c) => { box(c, 26, 60, 48, 9, 4, SKY); box(c, 26, 26, 9, 42, 4, SKY); line(c, [31, 68, 28, 99], INK, 3); line(c, [69, 68, 72, 99], INK, 3); },
  (c) => { box(c, 24, 14, 52, 40, 1, INK); box(c, 28, 18, 44, 32, 1, "#f3b8b0"); dot(c, 60, 28, 6, SUN); c.fillStyle = LEAF; c.beginPath(); c.moveTo(28, 50); c.lineTo(42, 30); c.lineTo(56, 50); c.fill(); },
];

/** A row of ten square pictures. */
export function paintThings(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size * DRAW.length; canvas.height = size;
  const c = canvas.getContext("2d")!;
  DRAW.forEach((draw, i) => {
    c.save(); c.translate(i * size, 0); c.scale(size / 100, size / 100);
    c.beginPath(); c.rect(1, 1, 98, 98); c.clip(); draw(c); c.restore();
  });
  return canvas;
}
export const THINGS = DRAW.length;
