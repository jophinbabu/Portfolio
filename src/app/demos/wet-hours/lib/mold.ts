/**
 * How long was it wet, and what can grow in that time?
 * Air and surface: Magnus form with the coefficients of Alduchov and Eskridge (1996), as in Research Note 01 of Indoor Sciences.
 * Time and material: the mold index of ASHRAE Standard 160, addendum e, which is the VTT model of Hukka, Viitanen and Ojanen.
 */
export type Material = "wood" | "paper" | "cement" | "metal";
type Class = { name: string; example: string; k1: [number, number]; W: number; A: number; B: number; C: number; least: number; bend: number };
/** The four sensitivity classes of the standard, with an everyday name. */
export const MATERIALS: Record<Material, Class> = {
  wood: { name: "Untreated wood", example: "very sensitive", k1: [1, 2], W: 0, A: 1, B: 7, C: 2, least: 80, bend: 20 },
  paper: { name: "Paper-faced board", example: "sensitive", k1: [0.578, 0.386], W: 1, A: 0.3, B: 6, C: 1, least: 80, bend: 20 },
  cement: { name: "Cement or plastic", example: "medium resistant", k1: [0.072, 0.097], W: 1, A: 0, B: 5, C: 1.5, least: 85, bend: 7 },
  metal: { name: "Metal or glass", example: "resistant", k1: [0.033, 0.014], W: 1, A: 0, B: 3, C: 1, least: 85, bend: 7 },
};
/** The standard says a design must stay below 3: there mold can be seen without a microscope. */
export const LIMIT = 3;
/** Below this, dead mold still counts. The standard uses 0.1 of the decline measured on pine if nobody has tested the material. */
const DECLINE = 0.1;

/** Vapor pressure of saturated air, in Pa. */
export const full = (t: number) => 610.94 * Math.exp((17.625 * t) / (t + 243.04));
export function dewPoint(t: number, rh: number): number { const g = Math.log(Math.max(rh, 0.1) / 100) + (17.625 * t) / (243.04 + t); return (243.04 * g) / (17.625 - g); }
/** Humidity of the room air right at a colder surface, in percent. Above 100 there would be water, so it stops there. */
export const atSurface = (t: number, rh: number, surface: number) => Math.min(100, (rh * full(t)) / full(surface));
/** Is the surface at or below the dew point? */
export const isWet = (t: number, rh: number, surface: number) => rh * full(t) >= 100 * full(surface);

/** From this humidity on, mold can start on the material. */
export function critical(surface: number, m: Material): number { const c = MATERIALS[m]; return surface > c.bend ? c.least : Math.max(c.least, -0.00267 * surface ** 3 + 0.16 * surface ** 2 - 3.13 * surface + 100); }
/** The highest index the material can reach at this humidity. */
export function highest(surface: number, rh: number, m: Material): number { const c = MATERIALS[m], crit = critical(surface, m), x = (crit - rh) / (crit - 100); return c.A + c.B * x - c.C * x * x; }
export type State = { index: number; /** Hours since it stopped being damp enough. */ dry: number };
/** One hour. `rh` is the humidity at the surface. */
export function hour(s: State, surface: number, rh: number, m: Material): State {
  const c = MATERIALS[m];
  if (surface <= 0 || rh <= critical(surface, m)) { const dry = s.dry + 1, loss = dry <= 6 ? 0.00133 : dry < 24 ? 0 : 0.000667; return { index: Math.max(0, s.index - loss * DECLINE), dry }; }
  const k1 = s.index < 1 ? c.k1[0] : c.k1[1], k2 = Math.max(0, 1 - Math.exp(2.3 * (s.index - highest(surface, rh, m)))), slow = 168 * Math.exp(-0.68 * Math.log(surface) - 13.9 * Math.log(rh) + 0.14 * c.W + 66.02); return { index: s.index + (k1 * k2) / slow, dry: 0 };
}

/** One reading per hour. NaN means that nobody knows. */
export type Place = { name: string; note: string; material: Material; surface: Float32Array };
export type Log = { /** First hour, as if the local clock were UTC. */ start: number; t: Float32Array; rh: Float32Array; places: Place[] };
export type Result = { /** Mold index after every hour. */ index: Float32Array; /** Humidity at the surface, NaN if unknown. */ rh: Float32Array; /** 0 dry, 1 damp enough for mold, 2 water, 3 unknown. */ state: Uint8Array; peak: number; wet: number; damp: number; known: number; /** Hour at which it reached 3, or null. */ seen: number | null; longest: { from: number; hours: number } };
export function run(log: Log, place: Place): Result {
  const n = log.t.length, index = new Float32Array(n), rh = new Float32Array(n), state = new Uint8Array(n); let s: State = { index: 0, dry: 0 }, peak = 0, wet = 0, damp = 0, known = 0, seen: number | null = null, streak = 0; const longest = { from: 0, hours: 0 };
  for (let i = 0; i < n; i++) {
    const t = log.t[i], h = log.rh[i], ts = place.surface[i];
    // Nothing is made up for missing hours: the index waits.
    if (Number.isNaN(t) || Number.isNaN(h) || Number.isNaN(ts)) { state[i] = 3; rh[i] = NaN; index[i] = s.index; streak = 0; continue; }
    known++; rh[i] = atSurface(t, h, ts); s = hour(s, ts, rh[i], place.material); index[i] = s.index; peak = Math.max(peak, s.index); const water = isWet(t, h, ts), moist = rh[i] > critical(ts, place.material); state[i] = water ? 2 : moist ? 1 : 0;
    if (water) wet++; if (water || moist) { damp++; streak++; if (streak > longest.hours) { longest.hours = streak; longest.from = i - streak + 1; } } else streak = 0; if (seen === null && s.index >= LIMIT) seen = i;
  }
  return { index, rh, state, peak, wet, damp, known, seen, longest };
}
/** What the numbers of the index mean, after Ojanen and others (2010). */
export const MEANING = ["No growth", "First growth, only under a microscope", "Several colonies, only under a microscope", "Visible, less than a tenth of the surface", "Visible, up to half of the surface", "Visible on more than half of the surface", "Thick growth on nearly all of it"];
export const meaning = (index: number) => MEANING[Math.min(6, Math.floor(Math.round(index * 10) / 10 + 1e-6))];
/** Part of the surface that is covered, drawn from the same table. */
export function cover(index: number): number { const at = [0, 0.004, 0.025, 0.09, 0.3, 0.66, 0.97], i = Math.max(0, Math.min(5.999, index)), a = Math.floor(i); return at[a] + (at[a + 1] - at[a]) * (i - a); }

/** Things people do about it. Each one changes the readings, and the same summer runs again. */
export type Fix = "colder" | "dry" | "wrap" | "gap";
export const FIXES: Record<Fix, { name: string; what: string }> = {
  colder: { name: "Set the AC 2° colder", what: "Room and surfaces are 2° colder. The water in the air stays the same." }, dry: { name: "Dry the air to 55%", what: "The room never goes above 55%." },
  wrap: { name: "Wrap the duct again", what: "The duct is 6° warmer outside, the ceiling board 4°." }, gap: { name: "Pull the wardrobe away", what: "Room air reaches the wall, so it is 2° warmer." },
};
export function repair(log: Log, fixes: ReadonlySet<Fix>): Log {
  if (!fixes.size) return log; const n = log.t.length, t = new Float32Array(log.t), rh = new Float32Array(log.rh), places = log.places.map((p) => ({ ...p, surface: new Float32Array(p.surface) }));
  if (fixes.has("colder")) for (let i = 0; i < n; i++) { const water = rh[i] * full(t[i]); t[i] -= 2; rh[i] = Math.min(100, water / full(t[i])); for (const p of places) p.surface[i] -= 2; }
  if (fixes.has("dry")) for (let i = 0; i < n; i++) rh[i] = Math.min(rh[i], 55);
  for (const p of places) { const up = (fixes.has("wrap") ? (/duct/i.test(p.name) ? 6 : /ceiling/i.test(p.name) ? 4 : 0) : 0) + (fixes.has("gap") && /wardrobe/i.test(p.name) ? 2 : 0); if (up) for (let i = 0; i < n; i++) p.surface[i] = Math.min(p.surface[i] + up, Math.max(p.surface[i], t[i] - 0.3)); }
  return { ...log, t, rh, places };
}
