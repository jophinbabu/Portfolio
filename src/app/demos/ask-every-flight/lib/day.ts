import { RULE, cleanRun, judge, lines } from "./gate.ts";

/** Gulf Air's public totals for 2025, divided by 365. Everything else in this file is invented. */
export const YEAR = { people: 6_647_879, flights: 52_099 };
export const FLIGHTS = Math.round(YEAR.flights / 365);
export const PEOPLE = Math.round(YEAR.people / 365);
export const ROWS = 25, ACROSS = 6, SEATS = ROWS * ACROSS;
export const DAY = 1440, BAKE = 30, LIMIT = 0.99, USUAL = 0.002, TEST_SECONDS = 1;

export type Way = "average" | "flights" | "first";
export const WAYS: Way[] = ["average", "flights", "first"];
/** 1 checked in on the old version, 2 on the new version, 3 could not check in. */
export type Mark = 1 | 2 | 3;
export type Day = {
  seed: number; broken: number; booked: number[];
  flight: Uint8Array; seat: Uint8Array; at: Float64Array; draw: Float64Array; luck: Float64Array;
};
export type Run = {
  way: Way; mark: Uint8Array; isNew: Uint8Array;
  /** minutes until somebody knew, or null when nobody did */ knew: number | null;
  answer: "released" | "stopped" | "wait"; hit: number; blamed: number | null;
  /** new version so far, when the decision was made */ tried: number; failed: number;
  /** new version, whole day */ allTried: number; allFailed: number;
};

export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeDay(seed: number): Day {
  const r = random(seed);
  const booked = Array.from({ length: FLIGHTS }, () => 108 + Math.floor(r() * 40));
  let gap = PEOPLE - booked.reduce((a, b) => a + b, 0);
  while (gap !== 0) {
    const i = Math.floor(r() * FLIGHTS), step = Math.sign(gap);
    if (booked[i] + step <= SEATS && booked[i] + step >= 90) { booked[i] += step; gap -= step; }
  }
  const broken = Math.floor(r() * FLIGHTS);
  const all: { f: number; s: number; at: number; draw: number; luck: number }[] = [];
  booked.forEach((n, f) => {
    const seats = Array.from({ length: SEATS }, (_, i) => i);
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(r() * (SEATS - i));
      [seats[i], seats[j]] = [seats[j], seats[i]];
      all.push({ f, s: seats[i], at: r() * DAY, draw: r(), luck: r() });
    }
  });
  all.sort((a, b) => a.at - b.at);
  return {
    seed, broken, booked,
    flight: Uint8Array.from(all, (p) => p.f), seat: Uint8Array.from(all, (p) => p.s),
    at: Float64Array.from(all, (p) => p.at), draw: Float64Array.from(all, (p) => p.draw), luck: Float64Array.from(all, (p) => p.luck),
  };
}

const RULES = lines(RULE);
export const TESTS = cleanRun(RULES);

/** Plays one day. `share` is the part of the people who get the new version during the test. */
export function play(day: Day, way: Way, share: number): Run {
  const n = day.at.length, mark = new Uint8Array(n), isNew = new Uint8Array(n);
  const ok = new Uint16Array(FLIGHTS), bad = new Uint16Array(FLIGHTS);
  let answer: Run["answer"] = "wait", knew: number | null = null, blamed: number | null = null;
  let hit = 0, tried = 0, failed = 0, allTried = 0, allFailed = 0, decided = false;

  if (way === "first") {
    let tests = 0;
    for (let f = 0; f < FLIGHTS && blamed === null; f++) {
      let good = 0, wrong = 0, said = judge(0, 0, RULES);
      while (said === "wait") {
        tests++; tried++;
        if (f === day.broken) { wrong++; failed++; } else good++;
        said = judge(good, wrong, RULES);
      }
      if (said === "stop") blamed = f;
    }
    answer = "stopped"; knew = (tests * TEST_SECONDS) / 60; decided = true;
  }

  for (let i = 0; i < n; i++) {
    if (way === "average" && !decided && day.at[i] >= BAKE) {
      decided = true; tried = allTried; failed = allFailed;
      const fine = tried > 0 && (tried - failed) / tried >= LIMIT;
      answer = fine ? "released" : "stopped";
      if (!fine) knew = BAKE;
    }
    const inTest = !decided && day.draw[i] < share;
    const fresh = inTest || (way === "average" && answer === "released");
    const f = day.flight[i], fault = fresh && f === day.broken, wrong = fault || day.luck[i] < USUAL;
    if (fresh) { isNew[i] = 1; allTried++; if (wrong) allFailed++; }
    if (fault) hit++;
    mark[i] = wrong ? 3 : fresh ? 2 : 1;
    if (way === "flights" && fresh) {
      if (wrong) bad[f]++; else ok[f]++;
      if (judge(ok[f], bad[f], RULES) === "stop") {
        decided = true; answer = "stopped"; knew = day.at[i]; blamed = f; tried = allTried; failed = allFailed;
      }
    }
  }
  if (!decided) { tried = allTried; failed = allFailed; }
  return { way, mark, isNew, knew, answer, hit, blamed, tried, failed, allTried, allFailed };
}

/** Chance that the average rule lets this release out: no more failures than the limit allows in the first minutes. */
export function letsItOut(share: number, minutes = BAKE) {
  const good = (PEOPLE * share * minutes) / DAY;
  const bad = good * (1 / FLIGHTS + USUAL);
  let out = 0, pBad = Math.exp(-bad);
  for (let x = 0; x < 60; x++) {
    // with x failures, at least x / (1 - LIMIT) people must have tried it
    const need = Math.ceil(x / (1 - LIMIT) - 1e-9) - x, mean = good - bad;
    let below = 0, term = Math.exp(-mean);
    for (let i = 0; i < Math.max(need, x === 0 ? 1 : 0); i++) { below += term; term *= mean / (i + 1); }
    out += pBad * Math.max(0, 1 - below);
    pBad *= bad / (x + 1);
  }
  return out;
}
