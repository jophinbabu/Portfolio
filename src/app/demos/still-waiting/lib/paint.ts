import { rgb } from "./shape.ts";

/** Paints wallpaper, floors, signs and pictures onto one big sheet. */
export const SHEET = 2048;
export type Cell = [number, number, number, number];
const W = 640, H = 410, D = 384, ROOMS = ["lab", "post", "xray", "ward", "records", "doctor"] as const;
export type RoomName = (typeof ROOMS)[number];
const cell = (x: number, y: number, w: number, h: number): Cell => [(x + 1.5) / SHEET, 1 - (y + h - 1.5) / SHEET, (x + w - 1.5) / SHEET, 1 - (y + 1.5) / SHEET];
export const WALL = Object.fromEntries(ROOMS.map((r, i) => [r, cell((i % 3) * (W + 8), Math.floor(i / 3) * (H + 8), W, H)])) as Record<RoomName, Cell>;
export const FLOOR = Object.fromEntries(ROOMS.map((r, i) => [r, cell((i % 3) * (W + 8), 2 * (H + 8) + Math.floor(i / 3) * (D + 8), W, D)])) as Record<RoomName, Cell>;
export const SIDE = Object.fromEntries(ROOMS.map((r, i) => [r, cell(i * 212, 2 * (H + D + 16), 204, 218)])) as Record<RoomName, Cell>;
export const SIGN = cell(1290, 2 * (H + D + 16), 740, 104), CLOCK = cell(1290, 2 * (H + D + 16) + 112, 124, 124), WRIST = cell(1424, 2 * (H + D + 16) + 112, 190, 124), BOOTH = cell(1624, 2 * (H + D + 16) + 112, 400, 90);
export const COLORS: Record<RoomName, string> = { lab: "#8fcdbf", post: "#eab54d", xray: "#24596b", ward: "#bcd8e8", records: "#aab868", doctor: "#7d2743" };

const shade = (hex: string, k: number) => { const c = rgb(hex); return `rgb(${c.map((x) => Math.round(255 * Math.max(0, Math.min(1, x * k)))).join(",")})`; };
export function sheet(font: string): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = SHEET; const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, SHEET, SHEET);
  const at = (cx: number, cy: number, w: number, h: number, draw: () => void) => { x.save(); x.beginPath(); x.rect(cx, cy, w, h); x.clip(); x.translate(cx, cy); draw(); x.restore(); };
  /** Corners are darker than the middle, as in a real room. */
  const corners = (w: number, h: number, top: number, side: number, low: number) => { const g = (x0: number, y0: number, x1: number, y1: number, a: number) => { const l = x.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, `rgba(48,10,34,${a})`); l.addColorStop(0.35, `rgba(48,10,34,${a * 0.32})`); l.addColorStop(1, "rgba(48,10,34,0)"); x.fillStyle = l; x.fillRect(0, 0, w, h); }; g(0, 0, 0, h * 0.42, top); g(0, h, 0, h * 0.74, low); g(0, 0, w * 0.17, 0, side); g(w, 0, w * 0.83, 0, side); };
  const lamp = (px: number, py: number, r: number, a: number) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,236,190,${a})`); g.addColorStop(1, "rgba(255,236,190,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  const frame = (l: number, t: number, w: number, h: number, wood: string, inside: () => void) => { x.fillStyle = "rgba(40,8,28,.28)"; x.fillRect(l + 5, t + 8, w, h); x.fillStyle = wood; x.fillRect(l, t, w, h); x.fillStyle = "#fffaf4"; x.fillRect(l + 6, t + 6, w - 12, h - 12); x.save(); x.beginPath(); x.rect(l + 9, t + 9, w - 18, h - 18); x.clip(); x.translate(l + 9, t + 9); inside(); x.restore(); };
  const dado = (y: number, color: string, panels: number) => { x.fillStyle = color; x.fillRect(0, y, W, H - y); x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(0, y, W, 5); x.fillStyle = "rgba(40,8,28,.2)"; x.fillRect(0, y + 8, W, 3); const w = W / panels; for (let i = 0; i < panels; i++) { x.strokeStyle = "rgba(40,8,28,.2)"; x.lineWidth = 3; x.strokeRect(i * w + 12, y + 24, w - 24, H - y - 46); x.strokeStyle = "rgba(255,255,255,.28)"; x.lineWidth = 2; x.strokeRect(i * w + 15, y + 27, w - 30, H - y - 52); } };
  const walls: Record<RoomName, () => void> = {
    lab() {
      x.fillStyle = COLORS.lab; x.fillRect(0, 0, W, H); x.fillStyle = "#f7fbf6"; x.fillRect(0, 205, W, H - 205); x.strokeStyle = "rgba(70,130,118,.32)"; x.lineWidth = 2; for (let r = 0; r < 8; r++) for (let i = -1; i < 14; i++) x.strokeRect(i * 48 + (r % 2) * 24, 205 + r * 26, 48, 26);
      x.fillStyle = "#2e8577"; x.fillRect(0, 198, W, 9); frame(438, 40, 150, 112, "#fff", () => { const k = ["#f3c0c8", "#eab54d", "#8fcdbf", "#bcd8e8", "#e98f72", "#cfd9a0"]; for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) if (r > 2 || i < 2 || i > 7) { x.fillStyle = k[(i * 5 + r) % 6]; x.fillRect(i * 11.2, r * 15.6, 9.6, 13.6); } });
    },
    post() { for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? COLORS.post : "#f0c266"; x.fillRect(i * 32, 0, 32, H); } dado(268, "#a65f2c", 5); },
    xray() { x.fillStyle = COLORS.xray; x.fillRect(0, 0, W, H); x.fillStyle = "#2f6b7e"; for (let r = 0; r < 14; r++) for (let i = 0; i < 22; i++) { x.beginPath(); x.arc(i * 30 + (r % 2) * 15, r * 30 + 12, 3, 0, 7); x.fill(); } dado(292, "#173f4d", 4); },
    ward() {
      x.fillStyle = COLORS.ward; x.fillRect(0, 0, W, H); for (let r = 0; r < 10; r++) for (let i = 0; i < 15; i++) { const px = i * 46 + (r % 2) * 23, py = r * 34 + 10; x.fillStyle = "#e9f3f6"; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.257) * 5, py + Math.sin(k * 1.257) * 5, 3.6, 0, 7); x.fill(); } x.fillStyle = "#e8a9b5"; x.beginPath(); x.arc(px, py, 2.6, 0, 7); x.fill(); } dado(286, "#fbf7f2", 6);
      frame(404, 46, 170, 176, "#fffdfa", () => { const g = x.createLinearGradient(0, 0, 0, 158); g.addColorStop(0, "#7fc3e6"); g.addColorStop(1, "#fbe3cf"); x.fillStyle = g; x.fillRect(0, 0, 160, 160); x.fillStyle = "#d99fa6"; [[8, 74, 16], [30, 52, 13], [48, 88, 20], [78, 40, 12], [96, 70, 18], [124, 94, 22]].forEach(([l, t, w]) => x.fillRect(l, t, w, 160)); x.fillStyle = "#c98590"; [[20, 98, 18], [66, 82, 14], [112, 108, 16]].forEach(([l, t, w]) => x.fillRect(l, t, w, 160)); x.fillStyle = "#fffdfa"; x.fillRect(73, 0, 7, 160); x.fillRect(0, 74, 160, 6); });
      x.fillStyle = "#f0b7c1"; for (const [a, d] of [[394, 1], [584, -1]]) { x.beginPath(); x.moveTo(a, 36); x.quadraticCurveTo(a + 46 * d, 110, a + 12 * d, 236); x.lineTo(a - 14 * d, 236); x.lineTo(a - 14 * d, 36); x.fill(); } x.fillStyle = "#a3264f"; x.fillRect(372, 30, 234, 8);
    },
    records() { x.fillStyle = COLORS.records; x.fillRect(0, 0, W, H); x.strokeStyle = "#bccb80"; x.lineWidth = 4; for (let i = -14; i < 30; i++) { x.beginPath(); x.moveTo(i * 30, 0); x.lineTo(i * 30 + H * 0.6, H); x.stroke(); x.beginPath(); x.moveTo(i * 30 + H * 0.6, 0); x.lineTo(i * 30, H); x.stroke(); } dado(276, "#6f3f2a", 5); },
    doctor() {
      x.fillStyle = COLORS.doctor; x.fillRect(0, 0, W, H); x.fillStyle = "#9a3b58"; for (let r = 0; r < 8; r++) for (let i = 0; i < 12; i++) { const px = i * 60 + (r % 2) * 30, py = r * 52 + 14; for (const k of [0, 1, 2, 3]) { x.save(); x.translate(px, py); x.rotate((k * Math.PI) / 2); x.beginPath(); x.ellipse(0, -11, 5, 10, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = "#c9894a"; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill(); x.fillStyle = "#9a3b58"; } dado(284, "#4c1a2c", 5);
      for (const t of [84, 160]) frame(282, t, 78, 62, "#d9a441", () => { x.fillStyle = "#6d5a58"; for (const [y, w] of [[8, 36], [17, 46], [25, 40]]) x.fillRect(30 - w / 2, y, w, 3); x.fillStyle = "#c73b3b"; x.beginPath(); x.arc(46, 36, 5, 0, 7); x.fill(); });
    },
  };
  const blot = (px: number, pz: number, rx: number, rz: number, a = 0.42) => { x.save(); x.translate(((px + 2.5) / 5) * W, (pz / 3) * D); x.scale((rx / 5) * W, (rz / 3) * D); const g = x.createRadialGradient(0, 0, 0.35, 0, 0, 1); g.addColorStop(0, `rgba(40,8,28,${a})`); g.addColorStop(1, "rgba(40,8,28,0)"); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const checks = (a: string, b: string, n: number) => { const s = W / n; for (let j = 0; j * s < D; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * s, j * s, s + 1, s + 1); } }, planks = (color: string, n: number) => { for (let j = 0; j < n; j++) { const h = D / n; let l = -((j * 137) % 200); while (l < W) { const w = 150 + ((j * 53 + l * 7) % 90); x.fillStyle = shade(color, 0.93 + (((l * 13 + j * 31) % 17) + 17) % 17 / 110); x.fillRect(l, j * h, w, h); x.fillStyle = "rgba(40,8,28,.25)"; x.fillRect(l, j * h, 2, h); l += w; } x.fillStyle = "rgba(40,8,28,.22)"; x.fillRect(0, j * h, W, 2); } };
  // The floor is painted from the back wall (top) to the open side (bottom).
  const floors: Record<RoomName, () => void> = {
    lab() { checks("#fdfdf9", "#a9d8cc", 12); blot(-0.3, 0.55, 2.4, 0.85); }, post() { planks("#c98a4b", 9); blot(-1.5, 1.4, 1.1, 0.7); blot(0.3, 1.3, 0.8, 0.8, 0.3); blot(1.75, 0.5, 0.9, 0.7); },
    xray() { checks("#c4d3d8", "#9fb6bf", 10); blot(-0.7, 0.9, 1.5, 0.85); blot(1.5, 0.4, 0.8, 0.5); }, ward() { x.fillStyle = "#efe3da"; x.fillRect(0, 0, W, D); x.strokeStyle = "#dccbc1"; x.lineWidth = 2; for (let i = 0; i < 11; i++) x.strokeRect(i * 64, -4, 64, D + 8); blot(-0.7, 1.1, 1.9, 1.1); },
    records() { const s = 40; for (let j = -1; j < 12; j++) for (let i = -1; i < 18; i++) { x.save(); x.translate(i * s, j * s); x.fillStyle = shade("#b9763f", (i + j) % 2 ? 0.94 : 1.08); x.fillRect(0, 0, s, s); x.strokeStyle = "rgba(40,8,28,.18)"; x.lineWidth = 2; for (let k = 0; k <= 3; k++) { x.beginPath(); if ((i + j) % 2) { x.moveTo(0, (k * s) / 3); x.lineTo(s, (k * s) / 3); } else { x.moveTo((k * s) / 3, 0); x.lineTo((k * s) / 3, s); } x.stroke(); } x.restore(); } blot(1.6, 1.4, 1.1, 0.7); blot(-1.3, 0.4, 1.2, 0.55); },
    doctor() { planks("#8a4b34", 8); x.fillStyle = "#2f6f73"; x.fillRect(70, 96, W - 140, D - 124); x.fillStyle = "#e9b44c"; x.fillRect(82, 108, W - 164, D - 148); x.fillStyle = "#a3264f"; x.fillRect(92, 118, W - 184, D - 168); for (let i = 0; i < 9; i++) { x.save(); x.translate(130 + i * 47.5, D / 2 + 42); x.rotate(Math.PI / 4); x.fillStyle = "#e9b44c"; x.fillRect(-15, -15, 30, 30); x.fillStyle = "#2f6f73"; x.fillRect(-9, -9, 18, 18); x.restore(); } blot(0.6, 1.4, 1.4, 0.8); },
  };
  ROOMS.forEach((r, i) => {
    at((i % 3) * (W + 8), Math.floor(i / 3) * (H + 8), W, H, () => { walls[r](); lamp(W / 2, 90, 300, r === "doctor" || r === "xray" ? 0.3 : 0.36); corners(W, H, 0.46, 0.3, 0.34); });
    at((i % 3) * (W + 8), 2 * (H + 8) + Math.floor(i / 3) * (D + 8), W, D, () => { floors[r](); corners(W, D, 0.5, 0.26, 0); });
    at(i * 212, 2 * (H + D + 16), 204, 218, () => { x.fillStyle = shade(COLORS[r], 0.86); x.fillRect(0, 0, 204, 218); const g = x.createLinearGradient(0, 0, 204, 0); g.addColorStop(0, "rgba(48,10,34,.42)"); g.addColorStop(0.6, "rgba(48,10,34,.05)"); g.addColorStop(1, "rgba(255,240,220,.14)"); x.fillStyle = g; x.fillRect(0, 0, 204, 218); const t = x.createLinearGradient(0, 0, 0, 90); t.addColorStop(0, "rgba(48,10,34,.3)"); t.addColorStop(1, "rgba(48,10,34,0)"); x.fillStyle = t; x.fillRect(0, 0, 204, 218); });
  });
  const y = 2 * (H + D + 16); x.textAlign = "center"; x.textBaseline = "middle";
  at(1290, y, 740, 104, () => { x.fillStyle = "#a3264f"; x.fillRect(0, 0, 740, 104); x.strokeStyle = "#f3c56a"; x.lineWidth = 5; x.strokeRect(9, 9, 722, 86); x.fillStyle = "#fff3e2"; x.font = `400 66px ${font}`; x.letterSpacing = "6px"; x.fillText("The Hospital", 373, 57); x.letterSpacing = "0px"; });
  at(1290, y + 112, 124, 124, () => { x.fillStyle = "#fff8ee"; x.fillRect(0, 0, 124, 124); x.fillStyle = "#4a1230"; for (let i = 0; i < 12; i++) { x.save(); x.translate(62, 62); x.rotate((i * Math.PI) / 6); x.fillRect(-2.5, -54, 5, i % 3 ? 8 : 14); x.restore(); } });
  at(1424, y + 112, 190, 124, () => {
    // A wrist on a light box.
    x.fillStyle = "#0c2a3c"; x.fillRect(0, 0, 190, 124); const g = x.createRadialGradient(95, 62, 10, 95, 62, 110); g.addColorStop(0, "#2a6d92"); g.addColorStop(1, "#0c2a3c"); x.fillStyle = g; x.fillRect(0, 0, 190, 124); x.strokeStyle = "rgba(214,240,252,.92)"; x.lineCap = "round"; const bone = (pts: number[][], w: number) => { x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    bone([[4, 48], [58, 52]], 13); bone([[4, 76], [58, 74]], 11); x.fillStyle = "rgba(214,240,252,.88)"; [[72, 50, 8], [73, 66, 8], [72, 80, 7], [87, 47, 7], [88, 61, 8], [87, 76, 7]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    [[100, 40, 126, 27, 146, 20, 160, 16], [102, 52, 132, 46, 156, 42, 176, 39], [103, 64, 134, 64, 160, 65, 182, 65], [101, 75, 130, 81, 154, 86, 172, 90]].forEach((p) => { bone([[p[0], p[1]], [p[2] - 3, p[3]]], 6.5); bone([[p[2] + 4, p[3]], [p[4] - 2, p[5]]], 5.5); bone([[p[4] + 4, p[5]], [p[6], p[7]]], 4.5); }); bone([[84, 90], [98, 102]], 6.5); bone([[103, 106], [116, 113]], 5.5);
  });
  at(1624, y + 112, 400, 90, () => { x.fillStyle = "#0b6e69"; x.fillRect(0, 0, 400, 90); x.fillStyle = "#fff6ea"; x.font = `400 44px ${font}`; x.fillText("Dubai records", 200, 49); });
  return c;
}
/** What the doctor sees. */
export function screen(x: CanvasRenderingContext2D, font: string, state: { kind: "empty" | "value" | "picture"; name: string; value: string; unit: string; high: boolean }, wait: number) {
  const w = x.canvas.width, h = x.canvas.height; x.fillStyle = state.kind === "empty" ? "#fbe9d2" : "#eafaf3"; x.fillRect(0, 0, w, h); x.fillStyle = state.kind === "empty" ? "#e8b36a" : "#0b6e69"; x.fillRect(0, 0, w, 34); x.textBaseline = "middle"; x.textAlign = "left"; x.fillStyle = state.kind === "empty" ? "#4a1230" : "#fff"; x.font = `600 21px ${font}`; x.fillText(state.name, 12, 18, w - 24);
  if (state.kind === "empty") { x.strokeStyle = "#cf7a3a"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.arc(w / 2, 94, 26, wait * 4, wait * 4 + 4.2); x.stroke(); }
  else if (state.kind === "value") { x.fillStyle = state.high ? "#c4242b" : "#0b4f4b"; x.textAlign = "center"; x.font = `700 66px ${font}`; x.fillText(state.value, w / 2, 88, w - 20); x.font = `600 21px ${font}`; x.fillText(state.unit, w / 2, 134, w - 20); }
  else { x.fillStyle = "#0c2a3c"; x.fillRect(8, 40, w - 16, h - 48); x.strokeStyle = "#d6f0fc"; x.lineCap = "round"; const b = (a: number, c: number, d: number, e: number, t: number) => { x.lineWidth = t; x.beginPath(); x.moveTo(a, c); x.lineTo(d, e); x.stroke(); }; b(20, 86, 84, 88, 13); b(20, 110, 84, 108, 11); [[112, 74, 168, 60], [116, 88, 184, 80], [118, 100, 188, 100], [114, 112, 176, 122]].forEach(([a, c, d, e]) => b(a, c, d, e, 7)); x.fillStyle = "#d6f0fc"; [[97, 84], [98, 98], [97, 110]].forEach(([a, c]) => { x.beginPath(); x.arc(a, c, 8, 0, 7); x.fill(); }); }
}
