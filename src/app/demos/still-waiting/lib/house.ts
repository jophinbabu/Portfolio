import { BOOTH, CLOCK, FLOOR, SIDE, SIGN, WALL, WRIST } from "./paint.ts";
import type { Cell, RoomName } from "./paint.ts";
import { Maker } from "./shape.ts";
import type { V } from "./shape.ts";

/** The doll's house: six rooms behind each other's doors, a lift in the middle and a gate beside it. */
export const UP = 3.42, HIGH = 3.2, DEEP = 3, ROOM: Record<RoomName, { x: number; y: number; lamp: number }> = { lab: { x: -5, y: 0, lamp: 1 }, post: { x: 0, y: 0, lamp: 2 }, xray: { x: 5, y: 0, lamp: 3 }, ward: { x: -5, y: UP, lamp: 4 }, records: { x: 0, y: UP, lamp: 5 }, doctor: { x: 5, y: UP, lamp: 6 } };
export const LIFT = { x: 0.35, z: 1.2 }, EDGE = "#fff4ee", WINE = "#a3264f", INK = "#4a1230", TEAL = "#0b6e69", GOLD = "#e2a63c";
/** Where a stuck pile lies, and where each doll stands. */
export const TRAY = { lab: [-3.55, 0.98, 0.62], post: [-0.75, 1.12, 1.45], xray: [3.1, 0.98, 1.05], records: [2.12, UP + 1.12, 1.45], gate: [9.05, 1.06, 2.42] } as Record<string, V>;

export function house(): Maker {
  const m = new Maker(), wall = (r: RoomName) => {
    const { x, y, lamp } = ROOM[r], l = x - 2.415, q = x + 2.415, t = y + HIGH, panel = (c: [V, V, V, V], n: V, uv: Cell) => m.panel(c, n, "#ffffff", { sheet: 1 }, uv); m.room = lamp;
    panel([[l, y, 0], [q, y, 0], [l, t, 0], [q, t, 0]], [0, 0, 1], WALL[r]); panel([[l, y, DEEP], [q, y, DEEP], [l, y, 0], [q, y, 0]], [0, 1, 0], FLOOR[r]); m.panel([[l, t, 0], [q, t, 0], [l, t, DEEP], [q, t, DEEP]], [0, -1, 0], "#e9d6d0");
    // Side walls, with a door towards the neighbours.
    for (const s of [-1, 1]) {
      const a = s < 0 ? l : q, n: V = [-s, 0, 0], [u0, v0, u1, v1] = SIDE[r], bit = (z0: number, z1: number, y0: number, y1: number) => panel([[a, y + y0, z0], [a, y + y0, z1], [a, y + y1, z0], [a, y + y1, z1]], n, [u0 + ((u1 - u0) * z0) / DEEP, v0 + ((v1 - v0) * y0) / HIGH, u0 + ((u1 - u0) * z1) / DEEP, v0 + ((v1 - v0) * y1) / HIGH]), outside = (s < 0 && x < 0 && r !== "post" && r !== "records") || (s > 0 && x > 0 && r === "doctor");
      if (outside) bit(0, DEEP, 0, HIGH); else { bit(0, 1.45, 0, HIGH); bit(2.78, DEEP, 0, HIGH); bit(1.45, 2.78, 2.3, HIGH); m.box([a + s * 0.02, y, 1.45], [0.13, 2.36, 0.09], EDGE, 0.02); m.box([a + s * 0.02, y, 2.78], [0.13, 2.36, 0.09], EDGE, 0.02); m.box([a + s * 0.02, y + 2.29, 2.115], [0.13, 0.1, 1.42], EDGE, 0.02); }
    }
    // A lamp with a warm shade.
    m.floor = null; const lx = x + (r === "post" || r === "records" ? -1.5 : 0); m.stick([lx, t, 1.5], [lx, t - 0.42, 1.5], 0.018, GOLD); m.turn([lx, t - 0.72, 1.5], "y", [[0.32, 0], [0.3, 0.06], [0.13, 0.26], [0.05, 0.32], [0.02, 0.33]], r === "doctor" ? TEAL : r === "xray" ? "#e98f72" : WINE, 18); m.ball([lx, t - 0.7, 1.5], 0.11, "#fff1c8", 0, Math.PI, 0, 10, { glow: 0.95 });
  };
  (Object.keys(ROOM) as RoomName[]).forEach(wall);
  // The cut edges.
  m.room = 0; for (const x of [-7.5, 7.5]) m.box([x, -0.22, DEEP / 2], [0.14, 2 * HIGH + 0.66, DEEP + 0.06], EDGE, 0.02); for (const x of [-2.5, 2.5]) for (const y of [0, UP]) { m.box([x, y, DEEP - 0.1], [0.16, HIGH, 0.24], EDGE, 0.02); }
  for (const y of [-0.22, HIGH, UP + HIGH]) m.box([0, y + 0.006, DEEP / 2], [15.14, 0.2, DEEP + 0.08], EDGE, 0.03);
  lab(m); post(m); xray(m); ward(m); records(m); doctor(m); roof(m); street(m); return m;
}
const bottle = (m: Maker, x: number, y: number, z: number, color: string, s = 1) => { m.turn([x, y, z], "y", [[0.0, 0], [0.09 * s, 0], [0.1 * s, 0.02 * s], [0.1 * s, 0.2 * s], [0.04 * s, 0.28 * s, "#f7f3ea"], [0.045 * s, 0.35 * s], [0, 0.35 * s]], color, 12); };
const plant = (m: Maker, x: number, y: number, z: number, s = 1) => { m.turn([x, y, z], "y", [[0, 0], [0.16 * s, 0], [0.22 * s, 0.3 * s], [0.24 * s, 0.34 * s], [0.18 * s, 0.34 * s], [0, 0.3 * s, "#5b3326"]], "#f7f0e6", 14); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (0.12 + (i % 3) * 0.09) * s; m.ball([x + Math.cos(a) * r, y + (0.5 + (i % 4) * 0.13) * s, z + Math.sin(a) * r], [0.12 * s, 0.17 * s, 0.12 * s], i % 2 ? "#3f8f68" : "#2f7a5a", 0, Math.PI, 0, 8); } };
const book = (m: Maker, x: number, y: number, z: number, n: number, seed: number) => { const k = [WINE, TEAL, GOLD, "#f3e3cf", "#24596b", "#e98f72"]; let p = x; for (let i = 0; i < n; i++) { const w = 0.07 + ((i * 7 + seed) % 4) * 0.016, h = 0.28 + ((i * 5 + seed) % 5) * 0.03; m.box([p + w / 2, y, z], [w, h, 0.2], k[(i * 5 + seed) % 6], 0.012); p += w + 0.006; } };

function lab(m: Maker) {
  m.room = 1; m.floor = 0; m.box([-5.3, 0, 0.5], [3.9, 0.84, 0.74], "#2e8577", 0.03); for (let i = 0; i < 6; i++) { m.box([-6.93 + i * 0.65, 0.1, 0.885], [0.56, 0.64, 0.03], "#3b9a8a", 0.012); m.ball([-6.75 + i * 0.65, 0.62, 0.91], 0.03, GOLD, 0, Math.PI, 0, 8); } m.floor = null; m.box([-5.3, 0.84, 0.52], [4.02, 0.08, 0.84], "#fffdf8", 0.02);
  // The analyzer that measures the blood.
  m.box([-6.45, 0.92, 0.46], [1.05, 0.72, 0.6], "#f4efe8", 0.07); m.box([-6.62, 1.22, 0.765], [0.52, 0.3, 0.03], "#173f4d", 0.012); m.box([-6.62, 1.27, 0.785], [0.4, 0.05, 0.01], "#7ff0cf", 0.004, { glow: 0.8 }); m.ball([-6.12, 1.45, 0.77], 0.045, "#54d6a4", 0, Math.PI, 0, 10, { glow: 0.7 }); m.box([-6.62, 1.0, 0.78], [0.5, 0.06, 0.04], "#c9bfb6", 0.01);
  for (let i = 0; i < 7; i++) { const x = -5.55 + i * 0.13; m.turn([x, 0.95, 0.62], "y", [[0, 0], [0.034, 0.02], [0.034, 0.3], [0.045, 0.3, ["#7a5ac0", "#d9a441", "#c4242b", "#4aa3d8"][i % 4]], [0.045, 0.4], [0, 0.41]], "#b5122e", 10); } m.box([-5.16, 0.92, 0.62], [1.0, 0.13, 0.16], "#f0c266", 0.02);
  // A microscope.
  m.box([-4.35, 0.92, 0.5], [0.36, 0.06, 0.34], INK, 0.02); m.stick([-4.35, 0.98, 0.38], [-4.35, 1.38, 0.38], 0.05, INK, 10); m.stick([-4.35, 1.12, 0.6], [-4.35, 1.56, 0.42], 0.055, "#fffaf2", 12); m.stick([-4.35, 1.54, 0.43], [-4.35, 1.66, 0.38], 0.04, INK, 10); m.box([-4.35, 1.08, 0.56], [0.24, 0.03, 0.24], INK, 0.01);
  m.box([-6.1, 2.1, 0.17], [2.1, 0.06, 0.32], "#fffaf2", 0.015); ["#e98f72", "#4aa3d8", "#eab54d", "#a3264f", "#5fb49c", "#e8a9b5", "#eab54d"].forEach((c, i) => bottle(m, -6.95 + i * 0.29, 2.16, 0.17, c, 0.82 + (i % 3) * 0.14)); m.box([TRAY.lab[0], 0.92, TRAY.lab[2]], [0.66, 0.05, 0.46], GOLD, 0.02);
}
function post(m: Maker) {
  m.room = 2; const k = ["#fffaf4", "#f3c0c8", "#bcd8e8", "#cfd9a0"], shelf = (x0: number, cols: number) => { m.box([x0 + (cols * 0.36) / 2, 0.95, 0.13], [cols * 0.36 + 0.1, 1.62, 0.26], "#7c4422", 0.02); for (let r = 0; r < 5; r++) for (let i = 0; i < cols; i++) { const x = x0 + 0.18 + i * 0.36, y = 1.0 + r * 0.31; m.box([x, y, 0.245], [0.31, 0.26, 0.04], "#4b2413", 0.01); if ((i * 7 + r * 3) % 4) for (let n = 0; n < 1 + ((i + r) % 3); n++) m.box([x, y + 0.01 + n * 0.045, 0.27], [0.25, 0.035, 0.05], k[(i + r + n) % 4], 0.008); } };
  shelf(-2.33, 5); shelf(1.12, 3); m.floor = 0; m.box([-1.3, 0, 1.42], [1.9, 0.96, 0.6], "#a65f2c", 0.04); for (let i = 0; i < 3; i++) m.box([-1.9 + i * 0.6, 0.14, 1.735], [0.5, 0.66, 0.03], "#8d4e22", 0.012); m.floor = null; m.box([-1.3, 0.96, 1.42], [2.04, 0.08, 0.72], "#7c4422", 0.025); m.box([TRAY.post[0], 1.04, TRAY.post[2]], [0.66, 0.05, 0.46], WINE, 0.02);
  // A stamp and a bell.
  m.turn([-1.95, 1.04, 1.52], "y", [[0, 0], [0.1, 0], [0.1, 0.05], [0.035, 0.08, "#7c4422"], [0.03, 0.18], [0.06, 0.24], [0, 0.29]], INK, 12); m.turn([-1.62, 1.04, 1.6], "y", [[0, 0], [0.12, 0], [0.12, 0.03], [0.1, 0.04, GOLD], [0.08, 0.1], [0, 0.13], [0.018, 0.13], [0, 0.17]], INK, 14);
  shaft(m); m.floor = 0; m.box([1.75, 0, 0.62], [0.8, 0.5, 0.6], "#c98a4b", 0.02); m.box([1.75, 0.5, 0.62], [0.12, 0.012, 0.61], "#f3e3cf", 0.004); m.box([1.62, 0.52, 0.6], [0.5, 0.34, 0.42], "#d9a068", 0.02); m.floor = null;
}
/** Brass posts for the lift, through both floors. */
function shaft(m: Maker) { for (const y of [0, UP]) { m.room = y ? 5 : 2; for (const [dx, dz] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) m.stick([LIFT.x + dx, y, LIFT.z + dz], [LIFT.x + dx, y + HIGH, LIFT.z + dz], 0.035, GOLD, 8); for (const h of [2.45, 3.05]) for (const [a, b] of [[[-0.62, 0.62], [0.62, 0.62]], [[-0.62, -0.62], [-0.62, 0.62]], [[0.62, -0.62], [0.62, 0.62]]]) m.stick([LIFT.x + a[0], y + h, LIFT.z + a[1]], [LIFT.x + b[0], y + h, LIFT.z + b[1]], 0.026, GOLD, 6); for (let i = 0; i < 6; i++) { const x = LIFT.x - 0.5 + i * 0.2; m.ring([x, y + 2.75, LIFT.z + 0.62], 0.1, 0.014, 0, 6.283, GOLD, 12, 5); } } }
function xray(m: Maker) {
  m.room = 3; m.floor = 0; m.box([4.05, 0, 0.95], [1.9, 0.62, 0.72], "#e98f72", 0.05); m.box([4.05, 0.62, 0.95], [2.0, 0.1, 0.8], "#fff6ee", 0.04); m.floor = null; m.ball([3.42, 0.78, 0.92], [0.26, 0.09, 0.24], "#fdfaf5", 0, Math.PI, 0, 12);
  // The machine hangs from the ceiling.
  m.stick([4.6, HIGH, 0.7], [4.6, 2.0, 0.7], 0.07, "#dfe7ea", 10); m.box([4.6, 1.62, 0.78], [0.5, 0.42, 0.56], "#f6f3ee", 0.08); m.turn([4.6, 1.44, 0.85], "y", [[0.2, 0], [0.14, 0.18], [0, 0.18]], "#24596b", 14); m.ball([4.6, 1.46, 0.85], 0.075, "#ffe9a8", 0, Math.PI, 0, 10, { glow: 0.9 }); m.box([4.95, HIGH - 0.09, 0.7], [2.2, 0.09, 0.16], "#dfe7ea", 0.02);
  m.box([6.15, 1.5, 0.07], [1.56, 1.06, 0.12], "#fffaf2", 0.03); m.panel([[5.45, 1.58, 0.14], [6.85, 1.58, 0.14], [5.45, 2.48, 0.14], [6.85, 2.48, 0.14]], [0, 0, 1], "#ffffff", { sheet: 1, glow: 0.75 }, WRIST);
  m.floor = 0; m.box([6.72, 0, 0.5], [0.95, 0.78, 0.6], "#f6f3ee", 0.04); m.floor = null; m.box([6.72, 0.78, 0.42], [0.56, 0.36, 0.05], INK, 0.02); m.box([6.72, 0.82, 0.45], [0.48, 0.28, 0.02], "#8fe3ef", 0.006, { glow: 0.55 }); m.box([TRAY.xray[0], 0.72, TRAY.xray[2]], [0.1, 0.2, 0.1], GOLD, 0.02); m.box([TRAY.xray[0], 0.92, TRAY.xray[2]], [0.66, 0.05, 0.46], GOLD, 0.02);
}
function ward(m: Maker) {
  const y = UP; m.room = 4; m.floor = y;
  for (const [x, h] of [[-7.05, 1.25], [-4.55, 0.85]]) { m.box([x, y, 1.1], [0.09, h, 1.24], "#fffdf8", 0.04); m.ball([x, y + h + 0.04, 0.52], 0.07, GOLD, 0, Math.PI, 0, 10); m.ball([x, y + h + 0.04, 1.68], 0.07, GOLD, 0, Math.PI, 0, 10); } m.box([-5.8, y + 0.32, 1.1], [2.45, 0.16, 1.12], "#fffdf8", 0.04); m.box([-5.8, y + 0.48, 1.1], [2.4, 0.2, 1.08], "#fdf6f0", 0.08); m.floor = null;
  m.box([-5.42, y + 0.6, 1.1], [1.62, 0.26, 1.16], "#e98f9f", 0.12); m.box([-6.12, y + 0.72, 1.1], [0.28, 0.17, 1.17], "#fffaf5", 0.07); m.box([-6.72, y + 0.66, 1.1], [0.55, 0.24, 0.86], "#fffdf8", 0.11);
  // Salma, with a scarf.
  m.ball([-6.58, y + 1.1, 1.14], [0.3, 0.31, 0.29], "#2f8f8b", 0, Math.PI, 0, 16); m.ball([-6.5, y + 1.09, 1.25], [0.22, 0.225, 0.21], "#c98d63", 0, Math.PI, 0, 16); m.ball([-6.35, y + 0.86, 1.18], [0.26, 0.2, 0.26], "#2f8f8b", 0, Math.PI, 0, 14); for (const dx of [-0.075, 0.075]) m.ball([-6.45 + dx, y + 1.12, 1.448], 0.022, INK, 0, Math.PI, 0, 8); m.ring([-6.45, y + 1.02, 1.445], 0.035, 0.008, 0.4, 2.74, INK, 8, 5);
  m.stick([-7.0, y, 0.38], [-7.0, y + 2.3, 0.38], 0.025, "#cfd6d8"); m.stick([-7.14, y + 2.28, 0.38], [-6.86, y + 2.28, 0.38], 0.02, "#cfd6d8"); m.box([-6.88, y + 1.85, 0.38], [0.2, 0.34, 0.08], "#bfe6ef", 0.04); m.stick([-6.88, y + 1.85, 0.38], [-6.5, y + 0.86, 0.75], 0.009, "#e9f3f6", 5);
  m.box([-4.05, y, 0.42], [0.62, 0.72, 0.52], "#fffdf8", 0.04); m.box([-4.05, y + 0.4, 0.69], [0.5, 0.2, 0.02], "#e9ded6", 0.01); bottle(m, -4.2, y + 0.72, 0.42, "#e98f9f", 0.85); m.ball([-3.92, y + 0.78, 0.44], 0.08, "#eab54d", 0, Math.PI, 0, 10); plant(m, -2.86, y, 0.42, 1.15);
}
function records(m: Maker) {
  const y = UP; m.room = 5; m.box([-1.42, y, 0.21], [2.0, 2.28, 0.4], "#7c4422", 0.03); for (let r = 0; r < 7; r++) for (let i = 0; i < 6; i++) { const px = -2.24 + i * 0.328, py = y + 0.1 + r * 0.305, out = (i * 3 + r * 5) % 17 === 0 ? 0.07 : 0; m.box([px, py, 0.41 + out], [0.295, 0.265, 0.05 + out], "#b9763f", 0.012); m.box([px, py + 0.12, 0.44 + out * 1.5], [0.14, 0.07, 0.012], "#fff6e6", 0.004); m.ball([px, py + 0.06, 0.45 + out * 1.5], 0.021, GOLD, 0, Math.PI, 0, 6); }
  shaft(m); m.room = 5; m.floor = y; m.box([1.72, y, 1.42], [1.34, 0.96, 0.6], "#6f3f2a", 0.04); for (let i = 0; i < 2; i++) m.box([1.4 + i * 0.64, y + 0.14, 1.735], [0.54, 0.66, 0.03], "#5a3120", 0.012); m.floor = null; m.box([1.72, y + 0.96, 1.42], [1.46, 0.08, 0.72], "#4b2413", 0.025); m.box([TRAY.records[0], y + 1.04, TRAY.records[2]], [0.56, 0.05, 0.44], WINE, 0.02);
  m.box([1.3, y + 1.04, 1.44], [0.42, 0.05, 0.32], "#fffaf2", 0.015); m.box([1.3, y + 1.09, 1.44], [0.38, 0.03, 0.28], "#aab868", 0.01); m.box([1.62, y + 1.75, 0.12], [1.3, 0.05, 0.22], "#7c4422", 0.012); book(m, 1.06, y + 1.8, 0.14, 11, 3); plant(m, 1.05, y, 0.36, 0.8);
}
function doctor(m: Maker) {
  const y = UP; m.room = 6; m.floor = y; m.box([5.75, y, 1.42], [2.3, 0.9, 0.72], "#4c1a2c", 0.05); for (const x of [5.1, 6.4]) m.box([x, y + 0.14, 1.785], [0.86, 0.6, 0.03], "#611f38", 0.012); m.floor = null; m.box([5.75, y + 0.9, 1.42], [2.46, 0.08, 0.86], "#2f0d1b", 0.025); m.box([5.75, y + 0.98, 1.42], [1.1, 0.012, 0.5], "#2f6f73", 0.004);
  // The screen hangs where everybody can read it.
  m.box([3.68, y + 0.98, 0.08], [1.96, 1.34, 0.14], "#f6f1ea", 0.05); m.panel([[2.79, y + 1.06, 0.156], [4.57, y + 1.06, 0.156], [2.79, y + 2.24, 0.156], [4.57, y + 2.24, 0.156]], [0, 0, 1], "#ffffff", { sheet: 2, glow: 0.92 });
  m.box([6.28, y + 1.86, 0.13], [1.62, 0.05, 0.26], GOLD, 0.012); book(m, 5.55, y + 1.91, 0.14, 15, 1); m.turn([6.68, y + 0.98, 1.3], "y", [[0, 0], [0.14, 0], [0.14, 0.03], [0.02, 0.05], [0.02, 0.4], [0.0, 0.4]], GOLD, 14); m.turn([6.68, y + 1.3, 1.3], "y", [[0.21, 0], [0.12, 0.22], [0, 0.23]], "#f3c56a", 16, { glow: 0.35 }); m.box([5.42, y + 0.98, 1.6], [0.34, 0.03, 0.26], "#fffaf2", 0.008); plant(m, 7.02, y, 0.42, 1.1);
}
function roof(m: Maker) {
  m.room = 0; const y = UP + HIGH + 0.22; m.box([0, y, 1.45], [15.7, 0.18, 3.3], "#fbdfe2", 0.05); m.box([0, y + 0.18, 1.35], [14.9, 0.62, 2.7], "#f9cdd4", 0.03);
  for (let i = 0; i < 38; i++) { const x = -7.2 + i * 0.389; if (Math.abs(x) > 3.6) m.turn([x, y + 0.18, 2.86], "y", [[0.05, 0], [0.09, 0.12], [0.05, 0.26], [0.07, 0.4], [0.05, 0.44]], "#fff4ee", 8); } for (const s of [-1, 1]) m.box([s * 5.5, y + 0.6, 2.86], [3.86, 0.1, 0.2], "#fff4ee", 0.03);
  // The sign and the clock gable.
  m.box([0, y + 0.1, 2.72], [7.1, 1.06, 0.2], "#fff4ee", 0.05); m.panel([[-3.42, y + 0.16, 2.83], [3.42, y + 0.16, 2.83], [-3.42, y + 1.12, 2.83], [3.42, y + 1.12, 2.83]], [0, 0, 1], "#ffffff", { sheet: 1 }, SIGN);
  m.turn([0, y + 1.62, 2.5], "z", [[0, 0], [0.88, 0], [0.92, 0.03], [0.92, 0.2], [0.8, 0.26], [0, 0.26]], "#fff4ee", 32); m.box([0, y + 1.02, 2.6], [2.5, 0.5, 0.26], "#fff4ee", 0.05); m.panel([[-0.66, y + 0.96, 2.775], [0.66, y + 0.96, 2.775], [-0.66, y + 2.28, 2.775], [0.66, y + 2.28, 2.775]], [0, 0, 1], "#ffffff", { sheet: 1 }, CLOCK); m.ring([0, y + 1.62, 2.77], 0.74, 0.085, 0, 6.2832, WINE, 32, 8);
  m.stick([0, y + 2.5, 2.6], [0, y + 2.72, 2.6], 0.03, GOLD); m.ball([0, y + 2.76, 2.6], 0.09, GOLD, 0, Math.PI, 0, 12);
  for (const s of [-1, 1]) { m.box([s * 4.0, y + 0.8, 1.0], [0.8, 0.9, 0.7], "#f9cdd4", 0.03); m.box([s * 4.0, y + 1.7, 1.0], [0.94, 0.12, 0.84], "#fff4ee", 0.03); for (const d of [-0.2, 0.2]) m.turn([s * 4.0 + d, y + 1.82, 1.0], "y", [[0.1, 0], [0.12, 0.03], [0.09, 0.26], [0.11, 0.3], [0, 0.3]], "#e98f72", 12); m.turn([s * 6.5, y + 0.8, 1.7], "y", [[0.5, 0], [0.5, 0.62], [0.62, 0.64, "#fff4ee"], [0.62, 0.74], [0.6, 0.75, TEAL], [0.05, 1.75], [0, 1.76]], "#f9cdd4", 24); m.ball([s * 6.5, y + 2.6, 1.7], 0.075, GOLD, 0, Math.PI, 0, 10); m.turn([s * 6.5, y + 1.14, 2.15], "z", [[0.17, 0], [0.17, 0.09], [0.13, 0.09], [0.13, 0.06, INK], [0, 0.06]], "#fff4ee", 18); }
}
/** The gate where Dubai's shared health record starts. */
function street(m: Maker) {
  m.room = 7; m.box([1.5, -0.5, 1.75], [19.5, 0.28, 4.6], "#d98c9c", 0.12); m.box([1.5, -0.24, 1.75], [19.3, 0.05, 4.4], "#f7c9d0", 0.02);
  m.box([9.75, -0.2, 1.2], [1.75, 0.2, 1.7], "#fff4ee", 0.04); m.box([9.75, 0, 0.55], [1.5, 2.25, 0.2], "#fbdfe2", 0.03); for (const s of [-1, 1]) m.box([9.75 + s * 0.68, 0, 1.1], [0.13, 2.25, 1.2], TEAL, 0.03); m.box([9.75, 0, 1.62], [1.4, 0.92, 0.16], TEAL, 0.03); m.box([9.75, 0.92, 1.64], [1.56, 0.07, 0.34], "#fff4ee", 0.02);
  for (let i = 0; i < 8; i++) m.box([9.12 + i * 0.18, 0.08, 1.71], [0.09, 0.76, 0.012], "#fff4ee", 0.004);
  m.turn([9.75, 2.25, 1.1], "y", [[0, 0], [1.02, 0], [1.02, 0.07], [0.96, 0.1, WINE], [0.62, 0.42], [0.62, 0.46, "#fff4ee"], [0.58, 0.5, WINE], [0.06, 1.0], [0.05, 1.2, GOLD], [0, 1.24]], "#fff4ee", 28); m.panel([[8.98, 1.86, 1.76], [10.52, 1.86, 1.76], [8.98, 2.21, 1.76], [10.52, 2.21, 1.76]], [0, 0, 1], "#ffffff", { sheet: 1 }, BOOTH); m.box([9.75, 1.84, 1.7], [1.58, 0.4, 0.09], TEAL, 0.02);
  m.box([TRAY.gate[0], 0, TRAY.gate[2]], [0.12, 1.0, 0.12], GOLD, 0.02); m.box([TRAY.gate[0], 0.98, TRAY.gate[2]], [0.62, 0.05, 0.44], WINE, 0.02); m.turn([8.42, -0.2, 2.75], "y", [[0, 0], [0.2, 0], [0.2, 0.1], [0.1, 0.16], [0.1, 1.18], [0.14, 1.22], [0, 1.24]], INK, 12);
  plant(m, -7.98, -0.19, 2.5, 1.25);
}
/** The bar at the gate. It turns around its left end. */
export function bar(): Maker { const m = new Maker(); m.room = 7; for (let i = 0; i < 7; i++) m.box([0.12 + i * 0.24, -0.06, 0], [0.24, 0.13, 0.08], i % 2 ? "#fff4ee" : "#c4242b", 0.012); m.ball([0, 0, 0.02], 0.1, GOLD, 0, Math.PI, 0, 12); return m; }
/** A painted cloud on two strings, as in a toy theatre. */
export function cloud(): Maker { const m = new Maker(); for (const [x, y, r] of [[-0.95, 0.02, 0.42], [-0.35, 0.28, 0.6], [0.42, 0.2, 0.52], [1.0, 0, 0.38], [0.1, -0.08, 0.5]]) m.ball([x, y, x * 0.05], [r, r * 0.86, 0.16], "#fff3f1", 0, Math.PI, 0, 22); m.box([0, -0.34, 0], [2.3, 0.32, 0.24], "#fff3f1", 0.11); for (const x of [-0.55, 0.6]) m.stick([x, 0.5, 0], [x, 14, 0], 0.014, "#c9707f", 5); return m; }
export function cabin(): Maker { const m = new Maker(); m.room = 8; m.box([0, 0, 0], [1.16, 0.07, 1.16], WINE, 0.02); m.box([0, 0.03, -0.56], [1.12, 2.3, 0.04], "#c9894a", 0.01); for (const s of [-1, 1]) m.stick([s * 0.55, 0.07, 0.55], [s * 0.55, 2.32, 0.55], 0.022, GOLD, 6); m.box([0, 2.3, 0], [1.16, 0.07, 1.16], WINE, 0.02); return m; }
export function hand(long: boolean): Maker { const m = new Maker(); m.room = 0; m.box([0, -0.06, 0], [long ? 0.045 : 0.065, long ? 0.56 : 0.4, 0.03], INK, 0.01); return m; }
export function letter(color = "#fffdf8", seal = "#c4242b"): Maker { const m = new Maker(); m.room = 8; m.box([0, -0.15, 0], [0.46, 0.3, 0.035], color, 0.012); m.stick([-0.21, 0.13, 0.022], [0, -0.01, 0.024], 0.007, "#c9b6ac", 4); m.stick([0.21, 0.13, 0.022], [0, -0.01, 0.024], 0.007, "#c9b6ac", 4); m.turn([0, -0.01, 0.016], "z", [[0, 0], [0.052, 0], [0.052, 0.014], [0.03, 0.022], [0, 0.022]], seal, 12); return m; }
export function phone(): Maker { const m = new Maker(); m.room = 6; m.box([0, 0, 0], [0.4, 0.14, 0.3], "#c4242b", 0.05); m.turn([0, 0.13, 0.02], "y", [[0, 0], [0.11, 0], [0.11, 0.03], [0.05, 0.045, "#fff4ee"], [0, 0.045]], "#8f1520", 14); m.stick([-0.22, 0.24, -0.04], [0.22, 0.24, -0.04], 0.035, "#c4242b", 8); for (const s of [-1, 1]) m.ball([s * 0.22, 0.2, -0.04], [0.07, 0.08, 0.08], "#c4242b", 0, Math.PI, 0, 10); return m; }

export type Dress = { skin: string; coat: string; low: string; hair?: string; hat?: "bell" | "cap" | "visor" | "nurse" | "lab"; bun?: boolean; beard?: boolean; glasses?: boolean; scope?: boolean; buttons?: string; tie?: string; belt?: string };
/** A wooden peg doll. The arms are separate, so they can move. */
export function doll(d: Dress, room: number): { body: Maker; arm: Maker } {
  const m = new Maker(); m.room = room; m.floor = 0; const front = (y: number) => (y < 0.5 ? 0.355 : y < 0.75 ? 0.33 : 0.29);
  m.turn([0, 0, 0], "y", [[0, 0], [0.3, 0], [0.345, 0.04], [0.36, 0.2], [0.362, 0.3, d.coat], [0.345, 0.55], [0.31, 0.78], [0.25, 0.95], [0.16, 1.03], [0, 1.05]], d.low, 24); m.floor = null;
  if (d.belt) m.turn([0, 0.42, 0], "y", [[0.358, 0], [0.368, 0.01], [0.366, 0.07], [0.35, 0.08]], d.belt, 24); if (d.buttons) for (const y of [0.52, 0.65, 0.78]) for (const s of [-1, 1]) m.ball([s * 0.09, y, front(y) - 0.012], 0.024, d.buttons, 0, Math.PI, 0, 8);
  if (d.tie) { m.box([0, 0.6, 0.315], [0.075, 0.28, 0.03], d.tie, 0.012); m.box([0, 0.86, 0.265], [0.09, 0.07, 0.04], d.tie, 0.015); } if (d.scope) { m.ring([0, 0.8, 0.16], 0.19, 0.02, Math.PI * 1.02, Math.PI * 1.98, INK, 16, 6); m.stick([0, 0.61, 0.2], [0, 0.58, 0.33], 0.018, INK, 6); m.ball([0, 0.56, 0.335], 0.042, "#dfe7ea", 0, Math.PI, 0, 10); }
  const y = 1.25; m.ball([0, y, 0], 0.275, d.skin, 0, Math.PI, 0, 22); for (const s of [-1, 1]) { m.ball([s * 0.095, y + 0.02, 0.255], [0.03, 0.036, 0.02], INK, 0, Math.PI, 0, 10); m.ball([s * 0.165, y - 0.065, 0.213], [0.045, 0.03, 0.02], "#e37f7a", 0, Math.PI, 0, 10); m.stick([s * 0.13, y + 0.1, 0.24], [s * 0.065, y + 0.108, 0.257], 0.009, d.hair ?? INK, 5); } if (!d.beard) m.ring([0, y - 0.052, 0.264], 0.045, 0.0085, Math.PI * 1.15, Math.PI * 1.85, INK, 8, 5);
  if (d.hair) m.ball([0, y + 0.012, -0.012], 0.293, d.hair, 0, 1.62, 0.52, 20); if (d.bun) m.ball([0, y + 0.2, -0.24], 0.13, d.hair ?? INK, 0, Math.PI, 0, 12); if (d.beard) m.ball([0, y - 0.075, 0.035], [0.255, 0.215, 0.245], d.hair ?? INK, 1.5, Math.PI, 0, 18);
  if (d.glasses) { for (const s of [-1, 1]) m.ring([s * 0.098, y + 0.02, 0.272], 0.066, 0.0095, 0, 6.2832, INK, 16, 5); m.stick([-0.034, y + 0.03, 0.282], [0.034, y + 0.03, 0.282], 0.009, INK, 5); }
  if (d.hat === "bell") { m.turn([0, y + 0.17, -0.02], "y", [[0.23, 0], [0.235, 0.02, GOLD], [0.235, 0.05, WINE], [0.215, 0.19], [0.17, 0.21], [0, 0.215]], WINE, 22); m.ball([0, y + 0.39, -0.02], 0.028, GOLD, 0, Math.PI, 0, 8); }
  if (d.hat === "cap") { m.turn([0, y + 0.14, -0.02], "y", [[0.265, 0], [0.265, 0.07, TEAL], [0.32, 0.17], [0.28, 0.23], [0, 0.25]], INK, 22); m.ball([0, y + 0.145, 0.2], [0.2, 0.02, 0.14], INK, 0, Math.PI, 0, 14); m.ball([0, y + 0.19, 0.262], 0.035, GOLD, 0, Math.PI, 0, 8); }
  if (d.hat === "visor") { m.turn([0, y + 0.1, 0], "y", [[0.283, 0], [0.288, 0.05]], TEAL, 22); m.ball([0, y + 0.11, 0.22], [0.22, 0.022, 0.17], TEAL, 0, Math.PI, 0, 14); } if (d.hat === "nurse") { m.turn([0, y + 0.21, -0.03], "y", [[0.19, 0], [0.225, 0.13], [0.2, 0.14], [0, 0.1]], "#fffdf8", 20); m.box([0, y + 0.25, 0.185], [0.03, 0.09, 0.02], "#c4242b", 0.004); m.box([0, y + 0.28, 0.186], [0.09, 0.03, 0.02], "#c4242b", 0.004); }
  if (d.hat === "lab") { m.ball([0, y + 0.03, -0.015], [0.3, 0.3, 0.3], "#bfe6ef", 0, 1.42, 0.3, 20); m.turn([0, y + 0.085, -0.02], "y", [[0.292, 0], [0.3, 0.025], [0.29, 0.05]], "#8fcfdc", 22); }
  const a = new Maker(); a.room = room; a.stick([0, 0, 0], [0, -0.38, 0], 0.075, d.coat, 12); a.ball([0, 0, 0], 0.082, d.coat, 0, Math.PI, 0, 12); a.ball([0, -0.42, 0], 0.07, d.skin, 0, Math.PI, 0, 12); return { body: m, arm: a };
}
