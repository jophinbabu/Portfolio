import { duration, type Cv } from "./cv.ts";

export type RuleId = "native" | "years" | "typescript" | "released" | "place";

export interface Rule {
  id: RuleId;
  name: string;
  weight: number;
  /** Without it the applicant is out, whatever the score. */
  must: boolean;
  /** Any of these words counts. Empty for the experience rule. */
  words: string[];
  /** Other ways people write the same thing, offered when they would change a result. */
  related: string[];
  years?: number;
}

export const RULES: Rule[] = [
  { id: "native", name: "React Native", weight: 30, must: true, words: ["React Native"], related: ["Expo", "RN"] },
  { id: "years", name: "Years of work", weight: 25, must: true, words: [], related: [], years: 3 },
  { id: "released", name: "Released an app", weight: 20, must: false, words: ["App Store", "Google Play", "Play Store"], related: ["TestFlight", "internal release"] },
  { id: "typescript", name: "TypeScript", weight: 15, must: false, words: ["TypeScript"], related: ["TS"] },
  { id: "place", name: "Already in the UAE", weight: 10, must: false, words: ["Dubai", "Abu Dhabi", "Sharjah", "UAE"], related: ["relocate"] },
];

export interface Finding {
  rule: RuleId;
  /** 0 not found, 0.5 only listed as a skill or partly met, 1 met. */
  met: number;
  /** Line of the CV that shows it. */
  line: number | null;
  /** The matched words in that line. */
  words: string;
  note: string;
  confirmed: boolean;
}

export interface Result { findings: Finding[]; score: number; blockedBy: RuleId[]; shortlisted: boolean }

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordAt = (text: string, words: string[]) => {
  for (const w of words) {
    const m = new RegExp(`(?<![\\w])${escape(w)}(?![\\w])`, w.length <= 2 ? "" : "i").exec(text);
    if (m) return m[0];
  }
  return "";
};

function check(rule: Rule, cv: Cv): Finding {
  const base = { rule: rule.id, confirmed: false };
  if (rule.years !== undefined) {
    const need = rule.years * 12;
    const line = cv.lines.findIndex((l) => l.section === "work");
    const has = duration(cv.months);
    if (cv.months >= need) return { ...base, met: 1, line, words: "", note: has };
    const short = need - cv.months;
    return { ...base, met: short <= 12 ? 0.5 : 0, line: line < 0 ? null : line, words: "", note: cv.months ? `${has}, short by ${duration(short)}` : has };
  }
  let listed: Finding | null = null;
  for (const [i, l] of cv.lines.entries()) {
    const words = wordAt(l.text, rule.words);
    if (!words) continue;
    if (l.section !== "skills" || rule.id === "place") return { ...base, met: 1, line: i, words, note: "" };
    listed ??= { ...base, met: 0.5, line: i, words, note: "In the skills list only, not in any job" };
  }
  return listed ?? { ...base, met: 0, line: null, words: "", note: "Not found in the CV" };
}

/** Rules a recruiter has confirmed after reading the applicant's reply. */
export type Confirmed = ReadonlySet<RuleId>;

export function screen(cv: Cv, rules: Rule[], cut: number, confirmed: Confirmed = new Set()): Result {
  const findings = rules.map((r) => {
    const f = check(r, cv);
    return confirmed.has(r.id) ? { ...f, met: 1, confirmed: true } : f;
  });
  const total = rules.reduce((s, r) => s + r.weight, 0) || 1;
  const score = Math.round((rules.reduce((s, r, i) => s + r.weight * findings[i].met, 0) / total) * 100);
  const blockedBy = rules.filter((r, i) => r.must && findings[i].met < (r.years !== undefined ? 1 : 0.5)).map((r) => r.id);
  return { findings, score, blockedBy, shortlisted: blockedBy.length === 0 && score >= cut };
}

export interface Applicant { id: string; name: string; cv: Cv }
export type ConfirmedBy = Record<string, Confirmed | undefined>;

/** People who would be on the shortlist if this one rule were met. Nothing else stands in their way. */
export function stoppedOnlyBy(rule: RuleId, people: Applicant[], rules: Rule[], cut: number, confirmed: ConfirmedBy = {}): Applicant[] {
  return people.filter((p) => {
    const own = confirmed[p.id] ?? new Set<RuleId>();
    return !screen(p.cv, rules, cut, own).shortlisted && screen(p.cv, rules, cut, new Set([...own, rule])).shortlisted;
  });
}

/** Another word for the same skill, found in CVs that the rule marks as not found. */
export function otherWords(rule: Rule, people: Applicant[]): { word: string; people: Applicant[] }[] {
  return rule.related
    .filter((w) => !rule.words.includes(w))
    .map((word) => ({ word, people: people.filter((p) => check(rule, p.cv).met === 0 && p.cv.lines.some((l) => wordAt(l.text, [word]))) }))
    .filter((x) => x.people.length > 0);
}

export function requirement(r: Rule): string {
  if (r.years !== undefined) return `${r.years} ${r.years === 1 ? "year" : "years"} of work`;
  return r.name;
}

export function letter(name: string, role: string, rules: Rule[], result: Result): string {
  const first = name.split(" ")[0];
  const good = result.findings.filter((f) => f.met === 1).length;
  const open = result.findings.filter((f) => f.met < 1);
  const by = new Map(rules.map((r) => [r.id, r]));
  if (result.shortlisted) return `Hello ${first},\n\nYou are on the shortlist for ${role}. We will write to you about the next step.`;
  return [
    `Hello ${first},`,
    "",
    `Thank you for applying for ${role}. You are not on the shortlist at the moment. We found ${good} of ${rules.length} requirements in your CV.`,
    "",
    "What we did not find, or only partly:",
    ...open.map((f) => `- ${requirement(by.get(f.rule)!)}: ${f.note.charAt(0).toLowerCase()}${f.note.slice(1)}`),
    "",
    "If we missed something, reply and show us. A person will read it before we decide.",
  ].join("\n");
}
