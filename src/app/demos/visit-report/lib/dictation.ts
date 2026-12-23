/** Turns what a nurse says after a home visit into the fields of the visit form. */

export interface Readings {
  pain: number | null;
  walked: number | null;
  systolic: number | null;
  diastolic: number | null;
  temperature: number | null;
  oxygen: number | null;
}
export type Task = "exercises" | "medicine" | "wound";
export interface Heard { readings: Readings; done: Task[]; notDone: Task[] }

export const EMPTY: Readings = { pain: null, walked: null, systolic: null, diastolic: null, temperature: null, oxygen: null };

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const isNumber = (w: string) => UNITS.includes(w) || TENS.includes(w) || w === "hundred";

/** "thirty seven point one" to 37.1, and spoken pressures such as "one thirty" to 130. */
export function wordsToDigits(text: string): string {
  const parts = text.toLowerCase().replace(/-/g, " ").split(/(\s+|[,.;:!?/]+)/).filter((p) => p !== "");
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (!isNumber(parts[i]) || parts[i] === "hundred") { out.push(parts[i]); continue; }
    let value = 0;
    let last = 0;
    let decimals = "";
    let end = i;
    for (let j = i; j < parts.length; j++) {
      const w = parts[j];
      if (/^\s+$/.test(w)) continue;
      const next = parts.slice(j + 1).find((p) => !/^\s+$/.test(p)) ?? "";
      if (w === "and" && value >= 100 && isNumber(next)) continue;
      if (w === "point" && UNITS.includes(next)) {
        for (let k = j + 1; k < parts.length; k++) {
          if (/^\s+$/.test(parts[k])) continue;
          const d = UNITS.indexOf(parts[k]);
          if (d < 0 || d > 9) break;
          decimals += d;
          end = k;
        }
        break;
      }
      if (w === "hundred") { value = (value || 1) * 100; last = 100; }
      else if (TENS.includes(w)) {
        const n = (TENS.indexOf(w) + 2) * 10;
        if (last && last < 10 && value < 10) value = value * 100 + n; // one thirty
        else if (!last || last === 100) value += n;
        else break;
        last = n;
      } else if (UNITS.includes(w)) {
        const n = UNITS.indexOf(w);
        if (!last && j === i) value = n;
        else if (last === 100 || (last >= 20 && last < 100 && n > 0 && n < 10)) value += n;
        else if (last < 10 && value > 0 && value < 10 && n >= 10) value = value * 100 + n; // one eighteen
        else break;
        last = n || 1;
      } else break;
      end = j;
    }
    out.push(decimals ? `${value}.${decimals}` : `${value}`);
    i = end;
  }
  return out.join("");
}

const within = (n: number, lo: number, hi: number) => (n >= lo && n <= hi ? n : null);
const NOT = /\b(?:no|not|did ?n.?t|does ?n.?t|refused|skipped|without|could ?n.?t|unable)\b/;
const GAP = "(?:\\s+(?!\\d)[a-z']+){0,5}?\\s+";

export function readDictation(text: string): Heard {
  const said = wordsToDigits(text).replace(/\s+/g, " ");
  const find = (re: RegExp, lo: number, hi: number) => {
    const m = re.exec(said);
    return m ? within(Number(m[1]), lo, hi) : null;
  };
  const readings: Readings = { ...EMPTY };

  readings.pain = find(new RegExp(`\\bpain${GAP}(\\d{1,2}(?:\\.\\d)?)(?!\\s*(?:m|metre|meter|percent|%))`), 0, 10);
  if (readings.pain === null && /\b(?:no|without|free of) pain\b|\bpain free\b/.test(said)) readings.pain = 0;

  readings.walked = find(new RegExp(`\\bwalk(?:ed|s|ing)?${GAP}(\\d{1,3})\\s*(?:m|metres?|meters?)\\b`), 0, 999) ?? find(/\b(\d{1,3})\s*(?:metres?|meters?)\b/, 0, 999);
  if (readings.walked === null && /\b(?:did ?n.?t|did not|could ?n.?t|could not|unable to|no) walk/.test(said)) readings.walked = 0;

  const bp = /\b(\d{2,3})\s*(?:over|\/|by)\s*(\d{2,3})\b/.exec(said);
  if (bp && within(Number(bp[1]), 60, 260) && within(Number(bp[2]), 30, 160)) {
    readings.systolic = Number(bp[1]);
    readings.diastolic = Number(bp[2]);
  }
  readings.temperature = find(new RegExp(`\\b(?:temp|temperature|fever)${GAP}(\\d{2}(?:\\.\\d)?)(?!\\d)`), 33, 43);
  readings.oxygen = find(new RegExp(`\\b(?:oxygen|spo2|sats?|saturation)${GAP}(\\d{2,3})\\b`), 50, 100);

  const done: Task[] = [];
  const notDone: Task[] = [];
  const topics: [Task, RegExp][] = [["exercises", /\bexercis/], ["medicine", /\b(?:medicines?|medications?|paracetamol|tablets?|injection|painkillers?)\b/], ["wound", /\b(?:wound|dressing)\b/]];
  for (const clause of said.split(/[,;!?]|\.(?!\d)|\bbut\b/))
    for (const [task, re] of topics)
      if (re.test(clause) && !done.includes(task) && !notDone.includes(task)) (NOT.test(clause) ? notDone : done).push(task);
  return { readings, done, notDone };
}
