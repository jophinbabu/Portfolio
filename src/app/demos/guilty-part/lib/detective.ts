import { CAUSES, chanceOfYes, fits, PARTS, QUESTION_LIST, type Fault, type Part, type Question } from "./machine.ts";

/**
 * Finds the broken part with as few questions as possible. It keeps a chance for every part, updates it with Bayes' rule
 * after each answer, and always asks the question that is expected to remove the most doubt.
 */
export type Answer = "yes" | "no" | "unsure";
export type Reply = { question: Question; answer: Answer };
export type Suspect = { part: Part; chance: number };

/** People make mistakes, so an answer never clears a part completely. A later answer can bring it back. */
export const SLIP = 0.05;
export const SURE = 0.85;
export const MOST_QUESTIONS = 7;
/** Below this chance a part flies home. */
export const CLEAR = 0.03;

const said = (q: Question, part: Part, yes: boolean) => { const p = SLIP + (1 - 2 * SLIP) * chanceOfYes(q, part); return yes ? p : 1 - p; };
function share(list: Suspect[]): Suspect[] {
  const all = list.reduce((n, s) => n + s.chance, 0);
  return list.map((s) => ({ part: s.part, chance: s.chance / all }));
}
const doubt = (list: Suspect[]) => -list.reduce((n, s) => n + (s.chance > 0 ? s.chance * Math.log2(s.chance) : 0), 0);

export const start = (fault: Fault): Suspect[] => share(PARTS.filter((p) => CAUSES[fault][p]).map((part) => ({ part, chance: CAUSES[fault][part]! })));
export function learn(list: Suspect[], { question, answer }: Reply): Suspect[] {
  return answer === "unsure" ? list : share(list.map((s) => ({ part: s.part, chance: s.chance * said(question, s.part, answer === "yes") })));
}
export const suspects = (fault: Fault, replies: Reply[]) => replies.reduce(learn, start(fault));
export const worst = (list: Suspect[]) => list.reduce((a, b) => (b.chance > a.chance ? b : a));

/** How much doubt this question removes on average, in bits. */
export function worth(list: Suspect[], question: Question) {
  const yes = list.reduce((n, s) => n + s.chance * said(question, s.part, true), 0);
  return doubt(list) - yes * doubt(learn(list, { question, answer: "yes" })) - (1 - yes) * doubt(learn(list, { question, answer: "no" }));
}
export function next(fault: Fault, replies: Reply[]): Question | null {
  const list = suspects(fault, replies);
  if (worst(list).chance >= SURE || replies.filter((r) => r.answer !== "unsure").length >= MOST_QUESTIONS) return null;
  const left = QUESTION_LIST.filter((q) => fits(q, fault) && !replies.some((r) => r.question === q)).map((q) => [q, worth(list, q)] as const).sort((a, b) => b[1] - a[1]);
  return left.length && left[0][1] > 0.01 ? left[0][0] : null;
}

export function dice(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** What someone at the crane would say if this part is broken. */
export function witness(question: Question, part: Part, roll: () => number): Answer {
  if (roll() < 0.08) return "unsure";
  return roll() < SLIP + (1 - 2 * SLIP) * chanceOfYes(question, part) ? "yes" : "no";
}
/** The most likely answer. Used when someone breaks a part on the page. */
export const plain = (question: Question, part: Part): Answer => (chanceOfYes(question, part) >= 0.5 ? "yes" : "no");

export type Way = "best" | "list" | "none";
export type Score = { right: number; questions: number };
/** Breaks the crane many times and sends one part to the site each time. */
export function trial(way: Way, times: number, seed: number, faults: readonly Fault[]): Score {
  const roll = dice(seed);
  let right = 0, asked = 0;
  for (let i = 0; i < times; i++) {
    const fault = faults[i % faults.length], first = start(fault);
    let r = roll(), broken = first[0].part;
    for (const s of first) { broken = s.part; if ((r -= s.chance) <= 0) break; }
    const replies: Reply[] = [], order = QUESTION_LIST.filter((q) => fits(q, fault));
    while (way !== "none") {
      const best = next(fault, replies), question = best && (way === "best" ? best : order[replies.length]);
      if (!question) break;
      replies.push({ question, answer: witness(question, broken, roll) });
    }
    asked += replies.length;
    if (worst(suspects(fault, replies)).part === broken) right++;
  }
  return { right: right / times, questions: asked / times };
}
