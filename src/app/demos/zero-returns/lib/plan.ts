import { SENT, WANTED, customers, dice, shareBy } from "./day.ts";
import type { Shape } from "./day.ts";

export type Day = { sent: number; wanted: number; sold: number; returned: number; missed: number; forecast: number; emptyAt: number | null };
export type Way = "sales" | "clock";

export const WEEKS = 8, DAYS = WEEKS * 7, MEMORY = 14, SHOPS = 1000;

/** How many people wanted a bottle, if `sold` bottles were gone by `hour`. */
export const guess = (sold: number, hour: number, shape: Shape = "normal") => sold / Math.max(shareBy(hour, shape), 0.01);

/** The same for one line of the plan. The last bottle always goes a little early, so it counts one bottle less. It never believes more than three times what was sent. */
export function believe(day: Pick<Day, "sent" | "sold" | "emptyAt">, way: Way) {
  if (way === "sales" || day.emptyAt === null) return day.sold;
  return Math.max(day.sold, Math.min(3 * day.sent, guess(day.sold - 1, day.emptyAt)));
}

/** A bell curve from two rolls. */
const bell = (roll: () => number) => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());

/** `mean` people want a bottle on an average day. `start` is what the shop was sent until now. */
export type Shop = { mean: number; spread: number; seed: number; start: number };
export const FIRST: Shop = { mean: WANTED, spread: 0.2, seed: 7, start: SENT };

/** What happens in one shop when the plan learns only from its own past. Both ways see the same customers and use the same rule. */
export function run(shop: Shop, way: Way, extra = 0, days = DAYS): Day[] {
  const out: Day[] = [], past: number[] = Array(MEMORY).fill(shop.start);
  for (let d = 0; d < days; d++) {
    const roll = dice(shop.seed * 7919 + d), wanted = Math.max(1, Math.round(shop.mean * (1 + shop.spread * bell(roll))));
    const times = customers(wanted, roll);
    const forecast = past.slice(-MEMORY).reduce((a, b) => a + b, 0) / MEMORY, sent = Math.max(1, Math.round(forecast + extra));
    const sold = Math.min(sent, wanted), day: Day = { sent, wanted, sold, returned: sent - sold, missed: wanted - sold, forecast, emptyAt: wanted >= sent ? times[sent - 1] : null };
    out.push(day);
    past.push(believe(day, way));
  }
  return out;
}

export type Total = { sent: number; wanted: number; sold: number; returned: number; missed: number; accuracy: number; served: number; back: number };
/** `accuracy` is what the planner itself can see: its forecast against the sales. */
export function total(days: Day[]): Total {
  const add = (key: "sent" | "wanted" | "sold" | "returned" | "missed") => days.reduce((s, d) => s + d[key], 0);
  const sold = add("sold"), wanted = add("wanted"), sent = add("sent"), returned = add("returned");
  const off = days.reduce((s, d) => s + Math.abs(d.forecast - d.sold), 0);
  return { sent, wanted, sold, returned, missed: add("missed"), accuracy: 1 - off / sold, served: sold / wanted, back: returned / sent };
}

/** Many other shops. Here both plans start with the right number. */
export const shopNumber = (i: number): Shop => {
  const roll = dice(i + 1), mean = 12 + Math.round(roll() * 60);
  return { mean, start: mean, spread: 0.1 + 0.25 * roll(), seed: 100 + i };
};
export type Trial = { shops: number; soldMore: number; looksWorse: number; servedSales: number; servedClock: number; moreSold: number; moreBack: number };
export function trial(extra = 0, shops = SHOPS): Trial {
  const t: Trial = { shops, soldMore: 0, looksWorse: 0, servedSales: 0, servedClock: 0, moreSold: 0, moreBack: 0 };
  for (let i = 0; i < shops; i++) {
    const a = total(run(shopNumber(i), "sales", extra)), b = total(run(shopNumber(i), "clock", extra));
    if (b.sold > a.sold) t.soldMore++;
    if (b.accuracy < a.accuracy) t.looksWorse++;
    t.servedSales += a.served / shops; t.servedClock += b.served / shops;
    t.moreSold += b.sold - a.sold; t.moreBack += b.returned - a.returned;
  }
  return t;
}

/** The range that holds the real number 8 times out of 10, from one sold-out day (Wilson and Hilferty's approximation of the gamma distribution). */
export function range(sold: number, hour: number, shape: Shape = "normal"): [number, number] {
  const at = (z: number) => sold * (1 - 1 / (9 * sold) + z / (3 * Math.sqrt(sold))) ** 3 / Math.max(shareBy(hour, shape), 0.01);
  return [Math.max(sold, Math.round(at(-1.2816))), Math.round(at(1.2816))];
}
