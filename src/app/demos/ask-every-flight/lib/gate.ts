/** The rule for one flight: a sequential test (Wald). It can be asked after every single check-in. */
export type Answer = "stop" | "clear" | "wait";
export type Rule = {
  /** failures that are normal, as a share of check-ins */ normal: number;
  /** a flight with at least this share of failures counts as broken */ broken: number;
  /** chance of any false stop, over all flights together */ alarm: number;
  /** chance that a broken flight is ever cleared */ miss: number;
  /** how many flights are watched at the same time */ groups: number;
};
export const RULE: Rule = { normal: 0.01, broken: 0.5, alarm: 0.01, miss: 0.05, groups: 143 };
const TINY = 1e-9;

export type Lines = { up: number; down: number; slope: number };
export function lines(r: Rule): Lines {
  const k = Math.log((r.broken * (1 - r.normal)) / (r.normal * (1 - r.broken)));
  return {
    up: Math.log(r.groups / r.alarm) / k,
    down: Math.log(1 / r.miss) / k,
    slope: Math.log((1 - r.normal) / (1 - r.broken)) / k,
  };
}
export function judge(worked: number, failed: number, l: Lines): Answer {
  const n = worked + failed;
  if (failed + TINY >= l.up + l.slope * n) return "stop";
  if (failed - TINY <= l.slope * n - l.down) return "clear";
  return "wait";
}
/** How many failures in a row, from the first check-in on, stop the release. */
export const straightFails = (l: Lines) => Math.ceil(l.up / (1 - l.slope) - TINY);
/** How many check-ins without a failure clear a flight. */
export const cleanRun = (l: Lines) => Math.ceil(l.down / l.slope - TINY);
/** The largest number of check-ins at which this many failures still stop the release. */
export const failsWithin = (failed: number, l: Lines) => Math.floor((failed - l.up) / l.slope + TINY);
