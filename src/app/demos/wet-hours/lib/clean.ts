import type { Log, Material, Place } from "./mold.ts";
import { dice, PLACES, summer } from "./summer.ts";

/**
 * Reads the log of a sensor as it really arrives: two exports glued together, some days in Fahrenheit, commas for points,
 * a stuck probe, error codes, missing hours. It repairs what can be proven, drops what cannot, and says so. It never fills a gap.
 */
export type Kind = "units" | "comma" | "swapped" | "double" | "order" | "error" | "stuck" | "gap" | "unread";
export type Note = { kind: Kind; count: number; /** Lines in the file, counted from 1. */ lines: number[]; text: string };
export type Cleaned = { log: Log; notes: Note[]; lines: number; used: number; dates: "day first" | "month first" | "year first" };
export type Problem = { problem: string };
const HOUR = 36e5, MAX = 24 * 366, STUCK = 8;
const plural = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

type Moment = { a: number; b: number; c: number; h: number; m: number; yearFirst: boolean };
function moment(s: string): Moment | null {
  const x = /^\s*"?(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})[T ,]+(\d{1,2})[:.](\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?(?:Z|[+-]\d{2}:?\d{2})?"?\s*$/i.exec(s); if (!x) return null; let h = +x[4]; if (x[6]) h = (h % 12) + (/pm/i.test(x[6]) ? 12 : 0); return h > 24 ? null : { a: +x[1], b: +x[2], c: +x[3], h, m: +x[5], yearFirst: x[1].length === 4 };
}
const stamp = (x: Moment, dayFirst: boolean): number => { const [y, mo, d] = x.yearFirst ? [x.a, x.b, x.c] : dayFirst ? [x.c, x.b, x.a] : [x.c, x.a, x.b]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return NaN; return Math.round(Date.UTC(y < 100 ? 2000 + y : y, mo - 1, d, x.h, x.m) / HOUR) * HOUR; };
type Cell = { v: number; comma: boolean; f: boolean };
function cell(s: string): Cell { const t = s.replace(/"/g, "").trim(), m = /^([-+]?\d+(?:[.,]\d+)?)\s*(?:°\s*)?(c|f|%|rh)?\s*$/i.exec(t); return m ? { v: +m[1].replace(",", "."), comma: m[1].includes(","), f: m[2]?.toLowerCase() === "f" } : { v: NaN, comma: false, f: false }; }
function split(line: string, by: string): string[] { const out: string[] = []; let now = "", quoted = false; for (const ch of line) { if (ch === '"') quoted = !quoted; if (ch === by && !quoted) { out.push(now); now = ""; } else now += ch; } out.push(now); return out; }

export function clean(text: string, materials: Record<string, Material> = {}): Cleaned | Problem {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/), head = lines.findIndex((l) => /time|date/i.test(l)); if (head < 0) return { problem: "I can't find the line with the column names. It needs a column called Time or Date." };
  const by = [";", "\t", ","].map((c) => [c, lines[head].split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0], names = split(lines[head], by).map((n) => n.replace(/"/g, "").trim()), at = names.findIndex((n) => /time|date/i.test(n)), hum = names.findIndex((n) => /rh|humid/i.test(n)), temps = names.map((n, i) => i).filter((i) => i !== at && i !== hum && names[i] !== "" && !/battery|note|id\b/i.test(names[i]));
  if (hum < 0) return { problem: "I can't find a humidity column. Its name needs the word RH or Humidity." }; if (!temps.length) return { problem: "I can't find a temperature column." };
  const room = temps.find((i) => /room|air|indoor|temp/i.test(names[i])) ?? temps[0], probes = temps.filter((i) => i !== room), found: Record<Kind, number[]> = { units: [], comma: [], swapped: [], double: [], order: [], error: [], stuck: [], gap: [], unread: [] };
  const raw: { line: number; when: Moment; cells: Cell[] }[] = []; for (let i = head + 1; i < lines.length; i++) { if (!lines[i].trim() || /^\s*(#|\/\/)/.test(lines[i])) continue; const p = split(lines[i], by), when = moment(p[at] ?? ""); if (!when || p.length < 3) { if (!/time|date/i.test(lines[i])) found.unread.push(i + 1); continue; } raw.push({ line: i + 1, when, cells: names.map((_, k) => (k === at ? { v: NaN, comma: false, f: false } : cell(p[k] ?? ""))) }); }
  if (raw.length < 24) return { problem: "I need at least one day of hourly readings." };
  // 03/04 can be April or March. A number above 12 decides it, otherwise the order that keeps the readings closest together.
  const loose = raw.filter((r) => !r.when.yearFirst), jump = (first: boolean) => loose.reduce((sum, r, i) => { if (!i) return 0; const d = Math.abs(stamp(r.when, first) - stamp(loose[i - 1].when, first)); return sum + (Number.isNaN(d) ? 1e15 : Math.min(d, 1e13)); }, 0), dayFirst = !loose.length || jump(true) <= jump(false), dates = !loose.length ? "year first" : dayFirst ? "day first" : "month first";
  const rows = raw.map((r) => ({ ...r, at: stamp(r.when, dayFirst) })).filter((r) => { if (Number.isNaN(r.at)) found.unread.push(r.line); return !Number.isNaN(r.at); });
  for (let i = 1; i < rows.length; i++) if (rows[i].at < rows[i - 1].at) found.order.push(rows[i].line);
  const all = rows.map((r, i) => ({ ...r, i })).sort((a, b) => a.at - b.at || a.i - b.i), kept: typeof all = []; for (const r of all) { if (kept.length && kept[kept.length - 1].at === r.at) found.double.push(r.line); else kept.push(r); }
  const good = (v: number) => v > -5 && v < 60; let last = NaN, moist = NaN;
  for (const r of kept) {
    if (r.cells.some((c) => c.comma)) found.comma.push(r.line); const c = r.cells; let marked = false, swapped = false;
    // A room at 71 with 23 % air is either Fahrenheit, or the two columns changed places. The readings before it decide.
    if (c[room].v > 45 && c[hum].v < 45 && c[hum].v > 5) { const t0 = Number.isNaN(last) ? 24 : last, h0 = Number.isNaN(moist) ? 60 : moist, far = Math.abs((c[room].v - 32) / 1.8 - t0) + Math.abs(c[hum].v - h0) / 5, near = Math.abs(c[hum].v - t0) + Math.abs(c[room].v - h0) / 5; if (near < far) { [c[room], c[hum]] = [c[hum], c[room]]; swapped = true; } }
    for (const k of temps) { if (Number.isNaN(c[k].v)) continue; if (c[k].f || (c[k].v >= 50 && c[k].v <= 100)) { c[k].v = Math.round(((c[k].v - 32) / 1.8) * 10) / 10; marked = true; } }
    if (c[hum].v > 0 && c[hum].v <= 1) c[hum].v *= 100; if (marked) found.units.push(r.line); if (swapped) found.swapped.push(r.line);
    let wrong = false; for (const k of [...temps, hum]) if (Number.isNaN(c[k].v) || (k === hum ? c[k].v <= 1 || c[k].v > 100 : !good(c[k].v))) { c[k].v = NaN; wrong = true; } if (wrong) found.error.push(r.line); if (!Number.isNaN(c[room].v)) last = c[room].v; if (!Number.isNaN(c[hum].v)) moist = c[hum].v;
  }
  // The same number again and again while everything else moves: the probe hangs.
  for (const k of probes) for (let i = 0; i < kept.length; ) { let j = i; while (j + 1 < kept.length && kept[j + 1].cells[k].v === kept[i].cells[k].v) j++; if (j - i + 1 >= STUCK) for (let q = i + 1; q <= j; q++) { kept[q].cells[k].v = NaN; found.stuck.push(kept[q].line); } i = j + 1; }
  const start = kept[0].at, n = (kept[kept.length - 1].at - start) / HOUR + 1; if (n > MAX) return { problem: "This log covers more than a year. Please cut it into smaller parts." }; if (n < 24) return { problem: "I need at least one day of hourly readings." };
  const blank = () => new Float32Array(n).fill(NaN), t = blank(), rh = blank(), s = probes.map(blank); for (const r of kept) { const i = Math.round((r.at - start) / HOUR); t[i] = r.cells[room].v; rh[i] = r.cells[hum].v; probes.forEach((k, q) => { s[q][i] = r.cells[k].v; }); }
  let missing = 0; const holes: number[] = []; for (let i = 1; i < kept.length; i++) { const d = (kept[i].at - kept[i - 1].at) / HOUR - 1; if (d > 0) { missing += d; holes.push(kept[i].line); } }
  const tidy = (name: string) => name.replace(/\s*[([]?\s*(°\s*)?[CF]\s*[)\]]?\s*$/i, "").replace(/\s*(surface|temp(erature)?)\s*$/i, "").trim() || name, guess = (name: string): Material => materials[name] ?? (/duct|pipe|grille|metal|glass|window/i.test(name) ? "metal" : /wood|wardrobe|skirting|door/i.test(name) ? "wood" : /concrete|cement|tile|slab/i.test(name) ? "cement" : "paper"), known = (name: string) => PLACES.find((p) => p.name.toLowerCase() === name.toLowerCase());
  const places: Place[] = [{ name: "Middle of the room", note: known("Middle of the room")!.note, material: materials["Middle of the room"] ?? "paper", surface: t.map((v) => v - 0.2) }, ...probes.slice(0, 3).map((k, q) => { const name = tidy(names[k]), p = known(name); return { name: p?.name ?? name, note: p?.note ?? "From your file", material: materials[name] ?? p?.material ?? guess(name), surface: s[q] }; })];
  const notes: Note[] = [], add = (kind: Kind, words: string, count = found[kind].length) => { if (count) notes.push({ kind, count, lines: [...found[kind]].sort((a, b) => a - b), text: words }); };
  add("units", `${plural(found.units.length, "line")} in Fahrenheit, changed to Celsius`); add("comma", `${plural(found.comma.length, "line")} with a comma instead of a point`); add("swapped", `${plural(found.swapped.length, "line")} with temperature and humidity in each other's place`); add("double", `${plural(found.double.length, "hour")} written twice, counted once`); add("order", `${plural(found.order.length, "jump")} back in time, put in order`); add("error", `${plural(found.error.length, "line")} with an error code or an empty cell, that value dropped`); add("stuck", `${plural(found.stuck.length, "reading")} from a probe that hung on one number, dropped`); add("unread", `${plural(found.unread.length, "line")} that I could not read`);
  if (missing) notes.push({ kind: "gap", count: missing, lines: holes, text: `${plural(missing, "hour")} missing, left empty and not guessed` });
  return { log: { start, t, rh, places }, notes, lines: lines.filter((l) => l.trim()).length, used: kept.length, dates };
}

/** The invented summer, spoiled the way real files are. */
export function messy(): string {
  const log = summer(), r = dice(77), two = (n: number) => String(n).padStart(2, "0"), out: string[] = ["Time;Room C;Room RH;Duct C;Ceiling board by the duct C;Wardrobe back C"], row = (i: number, how: { f?: boolean; comma?: boolean; us?: boolean; swap?: boolean; bad?: string; stuck?: number } = {}) => {
    const d = new Date(log.start + i * HOUR), time = how.us ? `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${d.getUTCHours() % 12 || 12}:00 ${d.getUTCHours() < 12 ? "AM" : "PM"}` : `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:00`, deg = (v: number) => (how.f ? `${(v * 1.8 + 32).toFixed(1)}` : v.toFixed(1));
    let cells = [deg(log.t[i]), log.rh[i].toFixed(1), deg(how.stuck ?? log.places[1].surface[i]), deg(log.places[2].surface[i]), deg(log.places[3].surface[i])]; if (how.swap) [cells[0], cells[1]] = [cells[1], cells[0]]; if (how.bad) cells[2] = how.bad; if (how.comma) cells = cells.map((c) => c.replace(".", ",")); out.push([time, ...cells].join(";"));
  };
  for (let i = 0; i < log.t.length; i++) {
    const day = Math.floor(i / 24); if (i >= 731 && i < 742) continue; if (i === 1500) { out.push("Time;Room C;Room RH;Duct C;Ceiling board by the duct C;Wardrobe back C"); for (let k = 1476; k < 1500; k++) row(k, { us: true }); }
    row(i, { f: day >= 24 && day < 27, comma: day >= 75 && day < 82, us: i >= 1500, swap: day === 95, stuck: i >= 2100 && i < 2119 ? log.places[1].surface[2100] : undefined, bad: r() < 0.006 ? ["999.9", "-40.0", "N/A", "", "--"][Math.floor(r() * 5)] : undefined });
  }
  return out.join("\n");
}
