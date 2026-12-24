import type { Log, Place } from "./mold.ts";
import { dewPoint, full } from "./mold.ts";

/** One invented summer in one invented bedroom in Dubai: 1 June to 28 September, a reading every hour. */
export const DAYS = 120, HOURS = DAYS * 24, START = Date.UTC(2026, 5, 1);
export function dice(seed: number) { let s = seed % 2147483647 || 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
export const PLACES: Omit<Place, "surface">[] = [
  { name: "Middle of the room", note: "The wall most people would check", material: "paper" },
  { name: "Duct", note: "Its wrapping is torn", material: "metal" },
  { name: "Ceiling board by the duct", note: "Paper-faced, and cold", material: "paper" },
  { name: "Wardrobe back", note: "Raw wood on the wall of a colder neighbor", material: "wood" },
];
export function summer(): Log {
  const r = dice(4111), g = () => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r()), t = new Float32Array(HOURS), rh = new Float32Array(HOURS), s = PLACES.map(() => new Float32Array(HOURS)); let slow = 0, room = 23.6, dew = 15.5, duct = 16;
  for (let i = 0; i < HOURS; i++) {
    const h = i % 24, day = Math.floor(i / 24), night = h >= 22 || h < 7, humid = Math.sin(((day - 20) / 120) * Math.PI) * 1.5; if (h === 0) slow = slow * 0.7 + g() * 0.55;
    // Two weeks in July the family is away: the thermostat is up, and humid air creeps in.
    const away = day >= 40 && day < 53, goal = away ? 26.5 : night ? 22.4 : 23.8, moist = (away ? 18.6 : night ? 17.6 : 15.4) + humid + slow + (h === 20 || h === 21 ? 0.7 : 0);
    room += (goal - room) * 0.35 + g() * 0.08; dew += (moist - dew) * 0.3 + g() * 0.12; duct += ((away ? 19.5 : night ? 14.8 : 16.4) - duct) * 0.5 + g() * 0.25; const neighbor = away ? 21.4 : night ? 20.0 : 20.9;
    t[i] = Math.round(room * 10) / 10; rh[i] = Math.round(((100 * full(dew)) / full(room)) * 10) / 10; s[0][i] = Math.round((room - 0.2 + g() * 0.05) * 10) / 10; s[1][i] = Math.round(duct * 10) / 10; s[2][i] = Math.round((duct + 3.1 + g() * 0.1) * 10) / 10; s[3][i] = Math.round((neighbor + g() * 0.12) * 10) / 10;
  }
  return { start: START, t, rh, places: PLACES.map((p, k) => ({ ...p, surface: s[k] })) };
}
export const dewOf = (log: Log, i: number) => dewPoint(log.t[i], log.rh[i]);
