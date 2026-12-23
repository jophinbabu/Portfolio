/** Reads plain CV text into lines, and works out how long someone has worked. */

export type Section = "name" | "work" | "skills" | "other";
export interface CvLine { text: string; section: Section }
export interface Cv { lines: CvLine[]; months: number }

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE = "(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+\\d{4}|\\d{1,2}/\\d{4}|\\d{4})";
const RANGE = new RegExp(`(${DATE})\\s*(?:to|-|–|—|until|till)\\s*(${DATE}|present|now|today|current)`, "i");
const HEADING = /^(?:work|work experience|experience|employment|professional experience|skills|technical skills|core skills|education|projects?|certifications?|languages|summary|about|profile)\s*:?$/i;

interface Moment { month: number; yearOnly: boolean }
function moment(text: string, now: Date): Moment {
  const t = text.trim().toLowerCase();
  if (/^(present|now|today|current)$/.test(t)) return { month: now.getUTCFullYear() * 12 + now.getUTCMonth(), yearOnly: false };
  const slash = /^(\d{1,2})\/(\d{4})$/.exec(t);
  if (slash) return { month: Number(slash[2]) * 12 + Number(slash[1]) - 1, yearOnly: false };
  const named = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(t);
  if (named) return { month: Number(named[2]) * 12 + MONTHS.indexOf(named[1]), yearOnly: false };
  return { month: Number(t) * 12, yearOnly: true };
}

/** Months from the first to the last month, both counted. Two bare years count as the gap between them. */
function span(line: string, now: Date): [number, number] | null {
  const m = RANGE.exec(line);
  if (!m) return null;
  const a = moment(m[1], now);
  const b = moment(m[2], now);
  const end = b.yearOnly ? b.month - 1 : b.month;
  return end >= a.month ? [a.month, end] : null;
}

/** Jobs held at the same time are counted once. */
export function monthsWorked(ranges: [number, number][]): number {
  let total = 0;
  let last = -1;
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    const from = Math.max(a, last + 1);
    if (b >= from) total += b - from + 1;
    last = Math.max(last, b);
  }
  return total;
}

export function readCv(text: string, now: Date): Cv {
  const rows = text.split("\n").map((r) => r.trim()).filter(Boolean);
  const ranges: [number, number][] = [];
  let section: Section = "other";
  const lines = rows.map((row, i): CvLine => {
    if (i === 0) return { text: row, section: "name" };
    if (HEADING.test(row)) {
      section = /skill/i.test(row) ? "skills" : /work|experience|employment/i.test(row) ? "work" : "other";
      return { text: row, section: "other" };
    }
    if (/^(?:technical |core )?skills\s*:/i.test(row)) return { text: row, section: "skills" };
    if (/^(?:education|languages|certifications?)\s*:/i.test(row) || /\b(?:university|college|b\.?tech|bachelor|b\.?sc|degree)\b/i.test(row)) return { text: row, section: "other" };
    const range = span(row, now);
    if (range) { ranges.push(range); section = "work"; }
    return { text: row, section };
  });
  return { lines, months: monthsWorked(ranges) };
}

export function duration(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const part = (n: number, w: string) => (n ? `${n} ${w}${n === 1 ? "" : "s"}` : "");
  return [part(y, "year"), part(m, "month")].filter(Boolean).join(" ") || "no dated work";
}
