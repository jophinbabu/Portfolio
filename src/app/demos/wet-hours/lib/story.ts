import type { Log, Place, Result } from "./mold.ts";
import { dewPoint, LIMIT, MATERIALS } from "./mold.ts";

const DAY = 24, MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const dateOf = (log: Log, i: number) => { const d = new Date(log.start + i * 36e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const num = (n: number) => Math.round(n).toLocaleString("en-US");
/** Names a likely cause from when the damp hours fall. Fixed rules, and it says what would prove it. */
export type Cause = { title: string; why: string; next: string };
export function cause(log: Log, place: Place, r: Result): Cause {
  const n = log.t.length, h0 = new Date(log.start).getUTCHours(), at = (i: number) => (i + h0) % DAY, night = (i: number) => at(i) >= 22 || at(i) < 7; let dn = 0, dd = 0, kn = 0, kd = 0; const days = new Map<number, number>();
  for (let i = 0; i < n; i++) { if (r.state[i] === 3) continue; if (night(i)) kn++; else kd++; if (r.state[i]) { if (night(i)) dn++; else dd++; days.set(Math.floor(i / DAY), (days.get(Math.floor(i / DAY)) ?? 0) + 1); } }
  if (r.damp < Math.max(24, r.known * 0.02)) return { title: "Nothing wrong here", why: `Only ${num(r.damp)} of ${num(r.known)} hours were damp enough for mold.`, next: "Check the colder places instead. A dry wall in the middle of the room proves little." };
  if (r.peak < 0.5 && r.damp < r.known * 0.2) return { title: "Damp at times, but never long enough", why: `It was damp for ${num(r.damp)} hours. The longest stretch was ${num(r.longest.hours)} hours, too short for mold on ${MATERIALS[place.material].name.toLowerCase()}.`, next: "Check the colder places. A dry wall in the middle of the room proves little." };
  const pn = dn / Math.max(1, kn), pd = dd / Math.max(1, kd), block = longestBlock(days);
  if (r.damp > r.known * 0.9) return { title: "Cold enough to be damp all day", why: `It was damp in ${Math.round((r.damp / r.known) * 100)}% of the hours, by day and by night.`, next: /duct|pipe/i.test(place.name) ? "Look at the wrapping of the duct first. Measure its outside with a probe." : "Look for a cold thing that touches it: a duct, a pipe, or a colder room." };
  if (pn > 0.35 && pn > pd * 1.8) return { title: "It happens at night", why: `Between 22:00 and 7:00 it was damp in ${Math.round(pn * 100)}% of the hours, by day in ${Math.round(pd * 100)}%.`, next: "Compare the night setting of the AC with the dew point, and check where humid air gets in while people sleep." };
  if (block.days >= 5 && block.damp > r.damp * 0.45) return { title: `It happened from ${dateOf(log, block.from * DAY)} to ${dateOf(log, (block.from + block.days - 1) * DAY)}`, why: `${Math.round((block.damp / r.damp) * 100)}% of the damp hours fall into these ${block.days} days.`, next: "Ask what was different then: an empty home, an AC that was off, a leak." };
  return { title: "Damp by day and by night", why: `Damp in ${Math.round(pn * 100)}% of the night hours and ${Math.round(pd * 100)}% of the day hours.`, next: "Look for a steady source: outdoor air through a gap, or an AC that cools without drying." };
}
/** Days in a row that were damp for at least 20 hours. */
function longestBlock(days: Map<number, number>) { let best = { from: 0, days: 0, damp: 0 }, now = { from: 0, days: 0, damp: 0 }; for (const d of [...days.keys()].sort((a, b) => a - b)) { const c = days.get(d)!; if (c < 20) continue; now = now.days && d === now.from + now.days ? { from: now.from, days: now.days + 1, damp: now.damp + c } : { from: d, days: 1, damp: c }; if (now.days > best.days) best = now; } return best; }

/** Checks the numbers in a written report against the readings. */
export type Claim = { from: number; to: number; text: string; verdict: "right" | "wrong" | "unknown"; say: string };
type Fact = { name: RegExp; unit: RegExp; get: (log: Log, p: number, r: Result[]) => { value: number; words: string }; near: number };
const mean = (a: Float32Array) => { let s = 0, n = 0; for (const v of a) if (!Number.isNaN(v)) { s += v; n++; } return s / n; }, most = (a: Float32Array) => { let m = -Infinity; for (const v of a) if (v > m) m = v; return m; }, least = (a: Float32Array) => { let m = Infinity; for (const v of a) if (v < m) m = v; return m; };
const dew = (log: Log) => log.t.map((t, i) => dewPoint(t, log.rh[i]));
const FACTS: Fact[] = [
  { name: /highest dew ?point|dew ?point (?:peaked|reached|rose)/i, unit: /°|deg|\bC\b/i, get: (l) => ({ value: most(dew(l)), words: "highest dew point" }), near: 0.25 }, { name: /dew ?point/i, unit: /°|deg|\bC\b/i, get: (l) => ({ value: mean(dew(l)), words: "average dew point" }), near: 0.25 },
  { name: /(?:highest|peak|max\w*) (?:room |indoor |relative )*humidity|humidity (?:peaked|reached|rose)/i, unit: /%|percent/i, get: (l) => ({ value: most(l.rh), words: "highest humidity" }), near: 0.6 }, { name: /humidity/i, unit: /%|percent/i, get: (l) => ({ value: mean(l.rh), words: "average humidity" }), near: 0.6 },
  { name: /(?:lowest|coldest|minimum)[^.]*?temperature|as cold as/i, unit: /°|deg|\bC\b/i, get: (l, p) => ({ value: least(l.places[p].surface), words: "lowest surface temperature" }), near: 0.15 },
  { name: /longest|in a row|without a break|continuous/i, unit: /hours?|\bh\b/i, get: (_, p, r) => ({ value: r[p].longest.hours, words: "longest damp stretch" }), near: 0.5 }, { name: /below (?:the|its) dew ?point|wet|water|condens/i, unit: /hours?|\bh\b/i, get: (_, p, r) => ({ value: r[p].wet, words: "hours with water" }), near: 0.5 }, { name: /damp/i, unit: /hours?|\bh\b/i, get: (_, p, r) => ({ value: r[p].damp, words: "damp hours" }), near: 0.5 },
  { name: /mold index|index/i, unit: /^/, get: (_, p, r) => ({ value: r[p].peak, words: "highest mold index" }), near: 0.06 },
];
/** Reads sentence by sentence. A place that is named stays the subject until another one is named. */
export function check(text: string, log: Log, results: Result[]): Claim[] {
  const out: Claim[] = []; let subject = -1; const words = log.places.map((p) => new RegExp(p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/^Middle of the room$/, "middle of the room").replace(/ by the duct$/i, "(?: by the duct)?"), "i"));
  for (const m of text.matchAll(/[^.!?\n]*(?:\.\d+[^.!?\n]*)*[.!?\n]?/g)) {
    const s = m[0], base = m.index; if (!s.trim()) continue; const order = words.map((w, i) => ({ i, at: s.search(w) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at || log.places[b.i].name.length - log.places[a.i].name.length); if (order.length) subject = order[0].i;
    for (const q of s.matchAll(/(-?\d[\d,]*(?:\.\d+)?)\s*(°\s?C|°|%|percent|hours?|h\b)?/gi)) {
      const i = q.index, value = +q[1].replace(/,/g, ""), before = s.slice(0, i), after = s.slice(i + q[0].length), unit = q[2] ?? ""; if (!unit && (/\b(?:day|line|TG|Standard|ASHRAE|class)\s*$/i.test(before) || /\d\s+(?:out )?of\s*$/i.test(before))) continue; if (!unit && /^\s*(?:June|July|August|September|October|May|days?|places?|:\d)/i.test(after)) continue; if (/\d:$/.test(before) || /^:\d/.test(after)) continue;
      const near = (f: Fact) => { let at = -1; for (const k of before.matchAll(new RegExp(f.name.source, "gi"))) at = k.index + k[0].length; const right = after.search(f.name); return at >= 0 ? i - at : right >= 0 && right < 45 ? right + 20 : Infinity; }, fits = FACTS.filter((f) => f.unit.test(unit) && (unit !== "" || f.unit.source === "^" || f.unit.source === "(?:)")).map((f, k) => ({ f, d: near(f) - (/longest/.test(f.name.source) ? 60 : 0), k })).filter((x) => x.d < 90).sort((a, b) => a.d - b.d || a.k - b.k), fit = fits[0]?.f, from = base + i, to = from + q[0].trimEnd().length;
      if (!fit) { out.push({ from, to, text: q[0].trim(), verdict: "unknown", say: "I can't tell which reading this number means." }); continue; }
      const needs = !/humidity|dew point/.test(fit.get(log, 0, results).words); if (needs && subject < 0) { out.push({ from, to, text: q[0].trim(), verdict: "unknown", say: "The text doesn't say which place this is about." }); continue; }
      const p = Math.max(0, subject), g = fit.get(log, p, results), digits = fit.unit.test("hours") && fit.unit.source !== "^" ? 0 : (q[1].split(".")[1] ?? "").length, truth = +g.value.toFixed(Math.max(digits, /index/.test(g.words) ? 1 : 0)), shown = truth.toLocaleString("en-US"), ok = Math.abs(value - g.value) <= Math.max(fit.near, 0.5 * 10 ** -digits + 1e-6), label = needs ? `${log.places[p].name}: ${g.words}` : g.words[0].toUpperCase() + g.words.slice(1);
      out.push({ from, to, text: q[0].trim(), verdict: ok ? "right" : "wrong", say: ok ? `${label}: the log says the same.` : `${label}: the log says ${shown}${/index/.test(g.words) ? "" : /°|deg/.test(fit.unit.source) ? " °C" : /%/.test(fit.unit.source) ? "%" : " hours"}.` });
    }
  }
  return out;
}
/** A draft as a language model might write it. Two of its numbers are wrong on purpose. */
export function draft(log: Log, r: Result[]): string {
  const f = (v: number, d = 1) => v.toFixed(d), wet = r.findIndex((_, i) => /wardrobe/i.test(log.places[i].name)), duct = r.findIndex((_, i) => /^duct/i.test(log.places[i].name));
  if (wet < 0 || duct < 0) { const k = r.length - 1, name = log.places[k].name.toLowerCase(); return `The average humidity in the room was ${f(mean(log.rh), 0)}% and the average dew point was ${f(mean(dew(log)) - 1.8)} °C. The ${name.replace(/^the /, "")} was wet for ${num(r[k].wet)} hours. Its longest damp stretch was ${num(r[k].longest.hours + 60)} hours, and its mold index reached ${f(r[k].peak)}.`; }
  return `The average humidity in the room was ${f(mean(log.rh), 0)}% and the average dew point was ${f(mean(dew(log)) - 1.8)} °C. The duct was below its dew point for ${num(r[duct].wet)} hours, so it is the main mold risk with a mold index of ${f(r[duct].peak)}. The wardrobe back was wet for only ${num(r[wet].wet)} hours. Its longest damp stretch was ${num(r[wet].longest.hours)} hours, and its mold index stayed at ${f(Math.max(0.4, r[wet].peak - 2))}, which cannot be seen.`;
}
export const above = (r: Result) => r.peak >= LIMIT;
export const materialName = (p: Place) => MATERIALS[p.material].name;
