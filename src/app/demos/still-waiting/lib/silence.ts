import { moment } from "./hl7.ts";

/**
 * Notices when a connection goes quiet. It learns how many messages are normal for each hour, and then counts how many
 * should have come since the last one. A quiet night is normal, a quiet morning is not.
 */
export const HOUR = 60, DAY = 1440;
export type Normal = { /** Messages per minute, for each hour of a working day and of a weekend day. */ rate: number[][]; days: number };
/** Saturday and Sunday, as in the UAE. Minutes count from 1 January 1970, which was a Thursday. */
const weekend = (t: number) => { const d = (Math.floor(t / DAY) + 4) % 7; return d === 6 || d === 0 ? 1 : 0; }, hourOf = (t: number) => Math.floor((((t % DAY) + DAY) % DAY) / HOUR);

export function learn(times: number[], from: number, to: number): Normal {
  const count = [0, 1].map(() => new Array<number>(24).fill(0)), minutes = [0, 1].map(() => new Array<number>(24).fill(0));
  for (let t = Math.ceil(from / HOUR) * HOUR; t + HOUR <= to; t += HOUR) minutes[weekend(t)][hourOf(t)] += HOUR;
  for (const t of times) if (t >= Math.ceil(from / HOUR) * HOUR && t < Math.floor(to / HOUR) * HOUR) count[weekend(t)][hourOf(t)]++;
  const total = (h: number) => (count[0][h] + count[1][h]) / Math.max(1, minutes[0][h] + minutes[1][h]);
  // Short histories borrow from the other kind of day.
  return { rate: [0, 1].map((k) => Array.from({ length: 24 }, (_, h) => (minutes[k][h] >= 2 * HOUR ? count[k][h] / minutes[k][h] : total(h)))), days: (to - from) / DAY };
}
/** How many messages normally come between two times. */
export function expected(n: Normal, a: number, b: number): number {
  let sum = 0; for (let t = a; t < b; ) { const next = Math.min(b, (Math.floor(t / HOUR) + 1) * HOUR); sum += (next - t) * n.rate[weekend(t)][hourOf(t)]; t = next; } return sum;
}
/** The first minute at which `limit` messages are overdue. */
export function due(n: Normal, last: number, limit: number, until = last + 7 * DAY): number {
  let sum = 0; for (let t = last; t < until; ) { const next = (Math.floor(t / HOUR) + 1) * HOUR, r = n.rate[weekend(t)][hourOf(t)], more = (next - t) * r; if (sum + more >= limit) return t + (limit - sum) / r; sum += more; t = next; } return until;
}
/** The lowest limit that would have rung at most `alarms` times for nothing in this history. */
export function tune(sizes: number[], alarms: number): number { const s = [...sizes].sort((a, b) => b - a); return (s[Math.min(alarms, s.length - 1)] ?? 0) * 1.0001 + 1e-6; }
export type Rule = { /** Rings when this many messages are overdue. */ messages: number; /** Rings after this many quiet minutes, whatever the hour. */ minutes: number; rang: number };
export type Rules = { hourly: Rule; fixed: Rule };
/** When a rule rings if nothing comes after `last`. */
export const rings = (n: Normal, r: Rule, last: number) => Math.min(last + r.minutes, r.messages === Infinity ? Infinity : due(n, last, r.messages, last + Math.min(r.minutes, 7 * DAY)));
/**
 * Two rules, both tuned on the same weeks to ring at most `alarms` times for nothing. The fixed one only counts minutes.
 * The hourly one also counts overdue messages. The alarms are shared out so that it finds a break as fast as possible, on average over a working day.
 */
export function rules(times: number[], n: Normal, alarms: number): Rules {
  const pairs = times.slice(1).map((t, i) => [expected(n, times[i], t), t - times[i]] as const), missed = pairs.map((p) => p[0]), quiet = pairs.map((p) => p[1]), fixed: Rule = { messages: Infinity, minutes: tune(quiet, alarms), rang: 0 }; fixed.rang = quiet.filter((q) => q >= fixed.minutes).length;
  const monday = (Math.floor((times[times.length - 1] ?? 0) / (7 * DAY)) * 7 + 4) * DAY; let best = fixed, wait = Infinity;
  for (let i = 0; i <= alarms; i++) for (let j = 0; i + j <= alarms || j === 0; j++) {
    const r: Rule = { messages: tune(missed, i), minutes: tune(quiet, j), rang: 0 }; r.rang = pairs.filter(([e, q]) => e >= r.messages || q >= r.minutes).length; if (r.rang > alarms) continue;
    let sum = 0; for (let h = 0; h < 24; h++) sum += rings(n, r, monday + h * HOUR + 10) - (monday + h * HOUR + 10); if (sum < wait) { wait = sum; best = r; }
  }
  return { hourly: best, fixed };
}
/** Reads times from a log: one per line, from whole HL7 messages, or like 2026-12-24 07:15. */
export function readTimes(text: string): number[] {
  const out: number[] = [];
  for (const line of text.split(/\r\n|\r|\n/)) {
    const l = line.trim(); if (!l) continue; const msh = /^MSH([^\w\s])/.exec(l), raw = msh ? (l.split(msh[1])[6] ?? "") : (/\d{4}-?\d{2}-?\d{2}[T ]?\d{2}:?\d{2}(?::?\d{2})?/.exec(l)?.[0] ?? ""), t = moment(raw.replace(/[-:T ]/g, "").replace(/(\d{12,14}).*/, "$1"));
    if (t && t.size >= 12) out.push(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) / 60000);
  }
  return out.sort((a, b) => a - b);
}

/** Four invented weeks of lab results before 24 December 2026. Results come in small bunches, as an analyzer sends them. */
export const TODAY = Date.UTC(2026, 11, 24) / 60000, STOPPED = TODAY + 8 * HOUR + 10, START = Date.UTC(2026, 10, 26) / 60000;
const PER_HOUR = [9, 7, 6, 6, 8, 16, 34, 52, 66, 71, 68, 60, 48, 46, 50, 47, 40, 32, 27, 24, 20, 17, 13, 11];
export function invent(seed = 11): number[] {
  let a = seed; const dice = () => { a = (a * 48271) % 2147483647; return a / 2147483647; }, out: number[] = [];
  for (let t = START; t < STOPPED; ) { const rate = (PER_HOUR[hourOf(t)] * (weekend(t) ? 0.62 : 1)) / HOUR / 2.1; t += -Math.log(1 - dice()) / rate; if (t >= STOPPED) break; const n = 1 + Math.floor(-Math.log(1 - dice()) * 1.35); for (let k = 0; k < n; k++) { const at = t + k * 0.25; if (at < STOPPED) out.push(Math.round(at * 60) / 60); } }
  return out.sort((x, y) => x - y);
}
