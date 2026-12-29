/** What a small test has seen so far, when check-ins come evenly over the day. */
export type Plan = { people: number; flights: number; share: number; minutes: number };

export const tried = (p: Plan) => (p.people * p.share * p.minutes) / 1440;
const each = (p: Plan) => tried(p) / p.flights;
/** Chance that a flight has fewer than `need` people in the test (Poisson). */
export function fewer(need: number, mean: number) {
  let term = Math.exp(-mean), sum = 0;
  for (let i = 0; i < need; i++) { sum += term; term *= mean / (i + 1); }
  return Math.min(1, sum);
}
export function seen(p: Plan, need: number) {
  const met = Math.round(p.flights * (1 - fewer(1, each(p))));
  const enough = Math.min(met, Math.round(p.flights * (1 - fewer(need, each(p)))));
  return { met, enough, never: p.flights - met };
}
/** Minutes until 95 of 100 flights have enough people in the test. */
export function minutesFor(p: Plan, need: number, part = 0.95) {
  let lo = 0, hi = 1;
  while (1 - fewer(need, hi) < part) hi *= 2;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (1 - fewer(need, mid) < part) lo = mid; else hi = mid; }
  return (hi * p.flights * 1440) / (p.people * p.share);
}
export function span(minutes: number) {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} ${m === 1 ? "minute" : "minutes"}`;
  if (m < 48 * 60) {
    const h = Math.floor(m / 60), rest = m % 60;
    return rest ? `${h} h ${rest} min` : `${h} ${h === 1 ? "hour" : "hours"}`;
  }
  return `${Math.round(m / 1440)} days`;
}
