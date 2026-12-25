import { bestQuestion, chances, isSure } from "./find.ts";
import type { Asked, Story } from "./find.ts";
import { dice, makeNight, reply } from "./night.ts";

export const LIMIT = 12;
export const NIGHTS = 1000;
export type Report = {
  nights: number; quiet: number;
  /** After n calls: how many nights had the right box on top, and how many were called for sure. */
  top: number[]; sure: number[];
  right: number; wrong: number; falseAlarms: number; callsUntilSure: number[];
};

export const emptyReport = (): Report =>
  ({ nights: 0, quiet: 0, top: Array(LIMIT).fill(0), sure: Array(LIMIT).fill(0), right: 0, wrong: 0, falseAlarms: 0, callsUntilSure: [] });

/** Plays many nights. After each call it may ask one question. It stops when it is sure. */
export function runNights(report: Report, from: number, count: number, ask: boolean, wrongMap: number) {
  for (let seed = from; seed < from + count; seed++) {
    const night = makeNight(seed, undefined, wrongMap), roll = dice(seed ^ 0x5bd1e995);
    const asked: Asked[] = [];
    if (night.truth === "none") {
      report.quiet++;
      for (let n = 1; n <= Math.min(LIMIT, night.calls.length); n++) {
        const calls = night.calls.slice(0, n), now = calls[n - 1].at;
        if (ask) { const q = bestQuestion(calls, asked, now); if (q) asked.push(reply(night, q, roll)); }
        const [first] = chances(calls, asked, now);
        if (isSure(first, calls.length + asked.length)) { report.falseAlarms++; break; }
      }
      continue;
    }
    report.nights++;
    let said: Story | null = null, best: Story = "none";
    for (let n = 1; n <= LIMIT; n++) {
      if (n <= night.calls.length && !said) {
        const calls = night.calls.slice(0, n), now = calls[n - 1].at;
        if (ask) { const q = bestQuestion(calls, asked, now); if (q) asked.push(reply(night, q, roll)); }
        const list = chances(calls, asked, now);
        best = list.find((c) => c.story !== "none")!.story;
        if (isSure(list[0], calls.length + asked.length)) { said = list[0].story; report.callsUntilSure.push(n); if (said === night.truth) report.right++; else report.wrong++; }
      }
      if (best === night.truth) report.top[n - 1]++;
      if (said === night.truth) report.sure[n - 1]++;
    }
  }
  return report;
}
