import type { Case, Gap, Process, Run } from "./process.ts";

const who = (p: Process, i: number) => p.steps[i]?.who.trim() || "Nobody";
const asks = (p: Process) => p.start.trim() || "the person who asked";

export function title(p: Process, c: Case): string {
  const w = who(p, c.step), check = p.steps[c.step]?.check;
  return c.kind === "yes" ? "Everybody says yes"
    : c.kind === "no" ? (check ? `${w} says no` : `${w} cannot do it`)
    : c.kind === "always-no" ? (check ? `${w} says no every time` : `${w} can never do it`)
    : c.kind === "away" ? `${w} is away for 10 days` : `${w} asks for something`;
}

export function ending(p: Process, r: Run): string {
  const days = r.day === 1 ? "1 day" : `${r.day} days`;
  return r.end === "done" ? `finished after ${days}` : r.end === "returned" ? `${asks(p)} has an answer after ${days}` : `stuck at ${who(p, r.gap!.step) === "Nobody" ? `step ${r.gap!.step + 1}` : who(p, r.gap!.step)}`;
}

/** A gap in plain words, and the button that closes it. */
export function explain(p: Process, { kind, step }: Gap): { what: string; why: string; fix: string } {
  const s = p.steps[step], w = who(p, step);
  switch (kind) {
    case "nobody": return { what: "Nobody lives here", why: `Step ${step + 1}, “${s.what.trim() || "no task yet"}”, has no name on it. Everybody thinks somebody else is doing it.`, fix: "Give it to the process owner" };
    case "no-way": return { what: s.check ? `${w} says no. And then?` : `${w} cannot do it. And then?`, why: "The process has no way for this. The request stays where it is, and nobody tells the person who asked.", fix: s.check ? "Send it back to be corrected, at most 2 times" : `Tell ${asks(p)} and stop` };
    case "no-limit": return { what: `${w} is away and nobody notices`, why: "There is no time limit, so the request just waits on the desk.", fix: s.backup.trim() ? "Pass it on after 2 days" : "After 2 days, pass it to a deputy" };
    case "no-backup": return { what: `${w} is away and nobody can step in`, why: "A reminder goes out, but there is no second person who may answer.", fix: "Name a deputy" };
    case "circle": return { what: `${w} can send it back forever`, why: "Nothing says how often. The request drives in circles until somebody gives up.", fix: "Allow it 2 times, then stop" };
    case "self": return { what: `${w} approves the own request`.replace("the own", "their own"), why: "The person who asks is also the person who says yes, so there is no real check.", fix: `Let the manager of ${w} approve` };
  }
}

const cell = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""');
/** The cases as a table for a tester. */
export function table(p: Process, runs: { c: Case; run: Run }[]): string {
  const rows = [["Case", "What must happen", "Working days", "Way"], ...runs.map(({ c, run }) => [title(p, c), run.end === "done" ? "The request is finished" : run.end === "returned" ? `${asks(p)} gets the answer and the reason` : "GAP: the request gets stuck", String(run.day), run.events.map((e) => e.say).join(" ")])];
  return `\ufeff${rows.map((r) => r.map((x) => `"${cell(x)}"`).join(",")).join("\r\n")}\r\n`;
}
