/** What happens when a step says no: nothing is planned, tell the person who asked and stop, back to them to correct it, or back one step. */
export type No = "none" | "stop" | "start" | "prev";
export type Step = {
  who: string; what: string;
  /** A check can be refused. A task can turn out to be impossible. */
  check: boolean;
  /** Working days until somebody notices. 0 means nobody does. */
  days: number;
  backup: string; no: No;
  /** How often it may go back. 0 means there is no limit. */
  rounds: number;
};
export type Process = { name: string; start: string; steps: Step[] };

export const AWAY = 10, MOST = 8;

export type GapKind = "nobody" | "no-way" | "no-limit" | "no-backup" | "circle" | "self";
export type Gap = { kind: GapKind; step: number };
export type Case = { id: string; kind: "yes" | "no" | "away" | "always-no" | "self"; step: number };

/** A place in the town: the house of the person who asked, a step, its backup, the end of a road, or the finish. */
export type Place = { at: "start" | "step" | "backup" | "dead" | "end"; step: number };
export type Event = { place: Place; day: number; say: string; stay: number; away: boolean };
export type Run = { events: Event[]; day: number; end: "done" | "returned" | "stuck"; gap: Gap | null };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const named = (s: Step) => s.who.trim() !== "";
const back = (s: Step) => s.no === "start" || s.no === "prev";

/** Every way a request can go: all say yes, each one says no, each one is away, and so on. */
export function cases(p: Process): Case[] {
  const list: Case[] = [{ id: "yes", kind: "yes", step: -1 }];
  p.steps.forEach((s, step) => {
    if (!named(s)) return;
    const add = (kind: Case["kind"]) => list.push({ id: `${kind}-${step}`, kind, step });
    add("no");
    if (back(s)) add("always-no");
    add("away");
    if (s.check && same(s.who, p.start)) add("self");
  });
  return list;
}

/** Sends one request through the process. */
export function run(p: Process, c: Case): Run {
  const events: Event[] = [], backs = p.steps.map(() => 0);
  let day = 0, i = 0, said = false, away = false;
  const go = (at: Place["at"], step: number, say: string, stay = 0, gone = false) => { events.push({ place: { at, step }, day, say, stay, away: gone }); day += stay; };
  const stop = (end: Run["end"], kind?: GapKind, step = i): Run => ({ events, day, end, gap: kind ? { kind, step } : null });

  go("start", -1, `${p.start || "Somebody"} sends a request.`);
  for (;;) {
    if (i >= p.steps.length) { go("end", -1, "Finished."); return stop("done"); }
    const s = p.steps[i];
    if (!named(s)) { go("step", i, "Nobody is responsible here."); return stop("stuck", "nobody"); }
    if (c.kind === "self" && c.step === i) { go("step", i, `${s.who} asked for it and also approves it.`); return stop("stuck", "self"); }
    if (c.kind === "away" && c.step === i && !away) {
      away = true;
      if (!s.days) { go("step", i, `${s.who} is away. Nobody notices.`, AWAY, true); return stop("stuck", "no-limit"); }
      if (!s.backup.trim()) { go("step", i, `${s.who} is away. A reminder goes out, but nobody can step in.`, AWAY, true); return stop("stuck", "no-backup"); }
      go("step", i, `${s.who} is away. After ${s.days === 1 ? "one day" : `${s.days} days`} it goes to ${s.backup}.`, s.days, true);
      go("backup", i, `${s.backup} takes over.`, 1);
      i++; continue;
    }
    const no = c.step === i && (c.kind === "always-no" || (c.kind === "no" && !said));
    if (!no) { go("step", i, `${s.who} ${s.check ? "says yes" : "is done"}.`, 1); i++; continue; }
    said = true;
    go("step", i, s.check ? `${s.who} says no.` : `${s.who} cannot do it.`, 1);
    if (s.no === "none") { go("dead", i, "Nobody planned what happens now."); return stop("stuck", "no-way"); }
    if (s.no === "stop" || (s.rounds > 0 && backs[i] >= s.rounds)) { go("start", -1, `${p.start || "The person who asked"} gets the answer and the reason.`); return stop("returned"); }
    if (!s.rounds && backs[i] >= 2) return stop("stuck", "circle");
    backs[i]++;
    if (s.no === "start" || i === 0) { go("start", -1, `${p.start || "The person who asked"} corrects it.`, 1); i = 0; } else i--;
  }
}

export type Result = { runs: { c: Case; run: Run }[]; gaps: { gap: Gap; stops: Case[] }[]; stuck: number };

export function test(p: Process): Result {
  const runs = cases(p).map((c) => ({ c, run: run(p, c) }));
  const gaps: Result["gaps"] = [];
  for (const { c, run: r } of runs) {
    if (!r.gap) continue;
    const known = gaps.find(({ gap }) => gap.kind === r.gap!.kind && gap.step === r.gap!.step);
    if (known) known.stops.push(c); else gaps.push({ gap: r.gap, stops: [c] });
  }
  return { runs, gaps: gaps.sort((a, b) => b.stops.length - a.stops.length || a.gap.step - b.gap.step), stuck: runs.filter((r) => r.run.end === "stuck").length };
}

/** One small change that closes a gap. */
export function fix(p: Process, { kind, step }: Gap): Process {
  const s = p.steps[step];
  const change: Partial<Step> =
    kind === "nobody" ? { who: "Process owner" }
    : kind === "no-way" ? (s.check ? { no: "start", rounds: 2 } : { no: "stop" })
    : kind === "circle" ? { rounds: 2 }
    : kind === "self" ? { who: `Manager of ${s.who.trim()}` }
    : { days: s.days || 2, backup: s.backup.trim() || `Deputy of ${s.who.trim()}` };
  return { ...p, steps: p.steps.map((x, i) => (i === step ? { ...x, ...change } : x)) };
}

export function fixAll(p: Process): Process {
  for (let i = 0; i < MOST * 7; i++) {
    const { gaps } = test(p);
    if (!gaps.length) break;
    p = fix(p, gaps[0].gap);
  }
  return p;
}

export const step = (who: string, what: string, more: Partial<Step> = {}): Step => ({ who, what, check: false, days: 0, backup: "", no: "none", rounds: 0, ...more });

export const EXAMPLES: Process[] = [
  { name: "A new delivery rider joins", start: "Recruiter", steps: [
    step("Document desk", "checks the ID and the licence", { check: true, days: 2 }),
    step("HR", "prepares the contract", { days: 1, backup: "HR shared inbox", no: "stop" }),
    step("", "orders the insurance"),
    step("IT", "opens the rider account", { days: 1, backup: "IT shift lead", no: "stop" }),
    step("Fleet supervisor", "approves the first shift", { check: true, no: "prev" }),
  ] },
  { name: "Somebody needs access to a system", start: "Employee", steps: [
    step("Line manager", "approves the access", { check: true, no: "stop" }),
    step("System owner", "checks that the role is right", { check: true, days: 2, no: "start" }),
    step("IT", "gives the access", { days: 1, backup: "IT shift lead" }),
  ] },
  { name: "A team wants to buy something", start: "Team lead", steps: [
    step("Team lead", "approves the need", { check: true, days: 2, backup: "Head of department", no: "stop" }),
    step("Finance", "checks the budget", { check: true, days: 3, no: "start" }),
    step("Purchasing", "orders it", { days: 2 }),
    step("Warehouse", "confirms the delivery", { check: true }),
  ] },
];

/** One step on each line: who, a colon or a tab, then what they do. */
export function read(text: string): Step[] {
  return text.split("\n").map((l) => l.replace(/^\s*(\d+[.)]|[-*])\s*/, "").trim()).filter(Boolean).slice(0, MOST).map((line) => {
    const cut = line.search(/[:\t]/);
    const who = cut < 0 ? "" : line.slice(0, cut).trim(), what = (cut < 0 ? line : line.slice(cut + 1)).trim();
    return step(who.slice(0, 40), what.slice(0, 80), { check: /\b(check|approve|confirm|sign|review|accept|verif|agree|decide)/i.test(what) });
  });
}
