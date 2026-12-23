import { EXACT, FACTS, last, matches, SILENT, WIDER, type Fact, type Levels, type Town } from "./town.ts";

/**
 * Decides how exactly each fact may leave the building. A request may only go out if at least `least` people fit it.
 * Among all the ways to do that, it takes the one that keeps most of what the question needs.
 */
export type Task = { id: string; needs: Partial<Record<Fact, number>> };
/** What each request really needs, out of 100. A fact that is not listed is not needed, so it never leaves. */
export const TASKS = [
  { id: "exercise", needs: { job: 45, age: 40, sex: 15 } },
  { id: "ride", needs: { area: 60, visit: 25, age: 15 } },
  { id: "food", needs: { children: 60, age: 25, sex: 15 } },
] as const satisfies readonly Task[];

/** How useful a fact still is at each level, from exact to nothing. */
const WORTH: Record<Fact, number[]> = { sex: [1, 0], age: [1, 0.85, 0.7, 0.35, 0], job: [1, 0.6, 0], children: [1, 0.75, 0.4, 0], area: [1, 0.5, 0], visit: [1, 0.7, 0.4, 0] };
export const kept = (task: Task, levels: Levels) => FACTS.reduce((n, f) => n + (task.needs[f] ?? 0) * WORTH[f][levels[f]], 0) / 100;

/** Every way to say the six facts, 1,440 in all. */
export const WAYS: Levels[] = FACTS.reduce<Levels[]>((all, f) => all.flatMap((l) => WIDER[f].map((_, i) => ({ ...l, [f]: i }))), [{ ...EXACT }]);
/** A task never gets more than it needs, even if the budget would allow it. */
export const trim = (task: Task, levels: Levels): Levels => Object.fromEntries(FACTS.map((f) => [f, task.needs[f] ? levels[f] : last(f)])) as Levels;
/** What is known after several requests: for each fact, the most exact thing that was said. */
export const together = (list: Levels[]): Levels => Object.fromEntries(FACTS.map((f) => [f, Math.min(last(f), ...list.map((l) => l[f]))])) as Levels;

function best(town: Town, person: number, least: number, tasks: readonly Task[]): Levels {
  const useful = FACTS.filter((f) => tasks.some((t) => t.needs[f])), value = (l: Levels) => tasks.reduce((n, t) => n + kept(t, l), 0);
  const ways = WAYS.filter((l) => FACTS.every((f) => useful.includes(f) || l[f] === last(f))).map((l) => [l, value(l)] as const).sort((a, b) => b[1] - a[1]);
  let found: Levels | null = null, top = -1, crowd = 0;
  for (const [l, v] of ways) {
    if (found && v < top - 1e-9) break;
    const n = matches(town, person, l).length;
    // Two equally useful ways: take the one with the bigger crowd.
    if (n >= least && n > crowd) { found = l; top = v; crowd = n; }
  }
  return found ?? SILENT;
}
export type Mode = "names" | "each" | "budget";
/** The levels for each task. `names` only removes the name, `each` checks every request alone, `budget` lets all requests share one crowd. */
export function plan(town: Town, person: number, mode: Mode, least: number, tasks: readonly Task[] = TASKS): Levels[] {
  if (mode === "names") return tasks.map(() => EXACT);
  if (mode === "each") return tasks.map((t) => best(town, person, least, [t]));
  const shared = best(town, person, least, tasks);
  return tasks.map((t) => trim(t, shared));
}

/**
 * One request at a time, for a hospital that does not know the next question yet. What was said before counts too:
 * the crowd is measured with this request added to all the earlier ones.
 */
export function ask(town: Town, person: number, task: Task, said: Levels, least: number): { levels: Levels; said: Levels; people: number } {
  let found = SILENT, top = -1, crowd = 0;
  const ways = WAYS.filter((l) => FACTS.every((f) => task.needs[f] || l[f] === last(f))).map((l) => [l, kept(task, l)] as const).sort((a, b) => b[1] - a[1]);
  for (const [l, v] of ways) {
    if (top >= 0 && v < top - 1e-9) break;
    const n = matches(town, person, together([said, l])).length;
    if (n >= least && n > crowd) { found = l; top = v; crowd = n; }
  }
  const now = together([said, found]);
  return { levels: found, said: now, people: matches(town, person, now).length };
}

export type Tally = { found: number; few: number; kept: number };
/** The same three modes for every patient of the town at once: how many end up alone, how many in too small a crowd, and how much detail is left. */
export function tally(town: Town, mode: Mode, least: number, tasks: readonly Task[] = TASKS): Tally {
  const people = town.age.length, key = (i: number, l: Levels) => FACTS.reduce((n, f) => n * 400 + WIDER[f][l[f]](town[f][i]), 0);
  const crowds = (l: Levels) => { const n = new Map<number, number>(), keys = new Float64Array(people); for (let i = 0; i < people; i++) { const k = (keys[i] = key(i, l)); n.set(k, (n.get(k) ?? 0) + 1); } return (i: number) => n.get(keys[i])!; };
  const solve = (group: readonly Task[]) => {
    const useful = FACTS.filter((f) => group.some((t) => t.needs[f])), value = (l: Levels) => group.reduce((n, t) => n + kept(t, l), 0), out = new Array<Levels>(people).fill(SILENT), size = new Uint16Array(people), top = new Float64Array(people).fill(-1);
    let open = people;
    for (const [l, v] of WAYS.filter((w) => FACTS.every((f) => useful.includes(f) || w[f] === last(f))).map((w) => [w, value(w)] as const).sort((a, b) => b[1] - a[1])) {
      if (!open && v < top.reduce((a, b) => Math.min(a, b), 9) - 1e-9) break;
      const crowd = crowds(l);
      for (let i = 0; i < people; i++) { if (top[i] >= 0 && v < top[i] - 1e-9) continue; const n = crowd(i); if (n >= least && n > size[i]) { if (top[i] < 0) open--; out[i] = l; size[i] = n; top[i] = v; } }
    }
    return out;
  };
  const plans = mode === "names" ? tasks.map(() => new Array<Levels>(people).fill(EXACT)) : mode === "each" ? tasks.map((t) => solve([t])) : (() => { const s = solve(tasks); return tasks.map((t) => s.map((l) => trim(t, l))); })();
  const known = new Map<string, { l: Levels; who: number[] }>();
  for (let i = 0; i < people; i++) { const l = together(plans.map((p) => p[i])), k = FACTS.map((f) => l[f]).join(); const e = known.get(k); if (e) e.who.push(i); else known.set(k, { l, who: [i] }); }
  let found = 0, few = 0;
  for (const { l, who } of known.values()) { const crowd = crowds(l); for (const i of who) { const n = crowd(i); if (n === 1) found++; if (n < least) few++; } }
  const detail = plans.reduce((n, p, t) => n + p.reduce((m, l) => m + kept(tasks[t], l), 0), 0) / (people * tasks.length);
  return { found: found / people, few: few / people, kept: detail };
}
