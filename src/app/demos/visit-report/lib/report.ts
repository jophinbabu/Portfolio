import type { Readings, Task } from "./dictation.ts";

export interface Visit extends Readings {
  number: number;
  date: string;
  nurse: string;
  done: Task[];
  words: string;
  /** Fields filled in after the visit. The report always says so. */
  addedLater: (keyof Readings)[];
}

export interface Plan {
  patient: string;
  reason: string;
  approved: number;
  until: string;
  goalWalked: number;
  goalPain: number;
  /** Set by the doctor for this patient. The app never decides them. */
  limits: { systolic: [number, number]; temperature: number; oxygen: number };
}

export const PLAN: Plan = {
  patient: "Mrs Layla, 68",
  reason: "Recovery at home after hip surgery",
  approved: 10,
  until: "5 January",
  goalWalked: 100,
  goalPain: 2,
  limits: { systolic: [100, 160], temperature: 38, oxygen: 94 },
};

const past = (number: number, date: string, nurse: string, pain: number | null, walked: number, systolic: number, diastolic: number, temperature: number, oxygen: number, words: string): Visit => ({
  number, date, nurse, pain, walked, systolic, diastolic, temperature, oxygen, words, done: ["exercises", "medicine", "wound"], addedLater: [],
});
export const PAST: Visit[] = [
  past(1, "7 Dec", "Nurse Anu", 8, 10, 142, 88, 37.4, 96, "Needed two people to stand up. Used the walking frame."),
  past(2, "9 Dec", "Nurse Anu", 7, 15, 138, 86, 37.2, 96, "Stood up with one person helping."),
  past(3, "12 Dec", "Nurse Grace", 6, 20, 136, 84, 37.0, 97, "Walked to the kitchen and back."),
  past(4, "14 Dec", "Nurse Grace", null, 25, 134, 84, 36.9, 97, "Slept better. Wound is dry."),
  past(5, "17 Dec", "Nurse Anu", 5, 35, 134, 82, 36.8, 97, "Stitches removed at the clinic yesterday."),
  past(6, "20 Dec", "Nurse Anu", 4, 40, 132, 82, 36.9, 98, "Climbed three steps with help."),
];

export const FIELD: Record<keyof Readings, string> = {
  pain: "pain score", walked: "walking distance", systolic: "blood pressure", diastolic: "blood pressure", temperature: "temperature", oxygen: "oxygen",
};

/** Readings outside the doctor's limits for this patient. */
export function alerts(r: Readings, plan: Plan): string[] {
  const out: string[] = [];
  const [lo, hi] = plan.limits.systolic;
  if (r.systolic !== null && (r.systolic < lo || r.systolic > hi)) out.push(`Blood pressure ${r.systolic}/${r.diastolic} is outside ${lo} to ${hi}`);
  if (r.temperature !== null && r.temperature >= plan.limits.temperature) out.push(`Temperature ${r.temperature} is ${plan.limits.temperature} or more`);
  if (r.oxygen !== null && r.oxygen < plan.limits.oxygen) out.push(`Oxygen ${r.oxygen}% is below ${plan.limits.oxygen}%`);
  return out;
}

export function missing(r: Readings): (keyof Readings)[] {
  return (Object.keys(FIELD) as (keyof Readings)[]).filter((k) => r[k] === null && k !== "diastolic");
}

const known = (visits: Visit[], key: "pain" | "walked") => visits.filter((v) => v[key] !== null).map((v) => ({ x: v.number, y: v[key]! }));

/** Average change per visit, from a straight line through the visits. */
export function pace(visits: Visit[], key: "pain" | "walked"): number {
  const pts = known(visits, key);
  if (pts.length < 2) return 0;
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
}

/** Visits still needed to reach the walking goal at the present pace. Null when there is no progress. */
export function visitsToGoal(visits: Visit[], plan: Plan): number | null {
  const last = known(visits, "walked").at(-1);
  if (!last) return null;
  if (last.y >= plan.goalWalked) return 0;
  const p = pace(visits, "walked");
  return p <= 0.5 ? null : Math.ceil((plan.goalWalked - last.y) / p);
}

/** A clear step back since the visit before: a quarter less walking, or pain up by 3 or more. */
export function gotWorse(visits: Visit[]): boolean {
  const [walkBefore, walkNow] = known(visits, "walked").slice(-2);
  const [painBefore, painNow] = known(visits, "pain").slice(-2);
  const latest = visits.at(-1)?.number;
  return Boolean((walkNow?.x === latest && walkNow.y < walkBefore.y * 0.75) || (painNow?.x === latest && painNow.y >= painBefore.y + 3));
}

export interface Outcome { used: number; left: number; needed: number | null; extra: number; title: string; text: string }

export function outcome(visits: Visit[], plan: Plan): Outcome {
  const used = visits.length;
  const left = plan.approved - used;
  const needed = visitsToGoal(visits, plan);
  const extra = needed === null ? 0 : Math.max(0, needed - left);
  const s = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`;
  if (gotWorse(visits)) return { used, left, needed: null, extra: 0, title: "Worse than the visit before", text: "Ask the doctor to see the patient's readings before you plan more visits." };
  if (needed === 0) return { used, left, needed, extra, title: "Walking goal reached", text: `She walked ${plan.goalWalked} metres or more. Ask the doctor whether the case can close.` };
  if (needed === null) return { used, left, needed, extra, title: "No clear progress", text: "Walking distance is not improving. Ask the doctor to review the plan." };
  if (extra > 0) return { used, left, needed, extra, title: `Ask for ${extra} more ${extra === 1 ? "visit" : "visits"}`, text: `At this pace the walking goal needs about ${s(needed)}. Only ${left} ${left === 1 ? "is" : "are"} left in the approval.` };
  return { used, left, needed, extra, title: "On track", text: `At this pace the walking goal needs about ${s(needed)}, and ${left} are left.` };
}

const change = (from: number, to: number, unit: string) => (from === to ? `stayed at ${to}${unit}` : `${to < from ? "fell" : "rose"} from ${from}${unit} to ${to}${unit}`);

export function summary(visits: Visit[], plan: Plan): string {
  const pain = known(visits, "pain");
  const walked = known(visits, "walked");
  const tasks = visits.filter((v) => v.done.includes("exercises")).length;
  return [
    `${plan.reason}. ${visits.length} of ${plan.approved} approved visits are complete.`,
    `Pain ${change(pain[0].y, pain.at(-1)!.y, " out of 10")}. The goal is ${plan.goalPain} or less.`,
    `Walking distance ${change(walked[0].y, walked.at(-1)!.y, " m")}. The goal is ${plan.goalWalked} m.`,
    `Exercises were done on ${tasks} of ${visits.length} visits.`,
  ].join(" ");
}

export function extensionLetter(visits: Visit[], plan: Plan, reviewed: boolean): string {
  const o = outcome(visits, plan);
  return [
    `Request to extend home care: ${plan.patient}`,
    "",
    summary(visits, plan),
    "",
    `At the present pace the walking goal needs about ${o.needed} more visits. ${o.left} ${o.left === 1 ? "is" : "are"} left. We request approval for ${o.extra} additional ${o.extra === 1 ? "visit" : "visits"}.`,
    "",
    `The visit records are attached. ${reviewed ? "The treating doctor has reviewed this request." : "DRAFT: waiting for review by the treating doctor."}`,
  ].join("\n");
}
