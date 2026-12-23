import { AREAS, dateOf, FACTS, FIELDS, fieldOf, JOB_NAMES, last, MONTHS, SIDES, type Fact, type Levels, type Town } from "./town.ts";
import type { Mode } from "./gateway.ts";

/** The order in which the page tells the facts. */
export const TOLD: Fact[] = ["sex", "children", "age", "job", "area", "visit"];
const HIDDEN: Record<Fact, string> = { sex: "sex", age: "age", job: "job", children: "children", area: "area", visit: "visit date" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** One fact in words, as exact or as wide as the level says. */
export function say(town: Town, person: number, f: Fact, level: number): string {
  const v = town[f][person];
  if (level >= last(f)) return `${HIDDEN[f]} hidden`;
  if (f === "sex") return v ? "female" : "male";
  if (f === "age") return level === 0 ? `aged ${v}` : level === 1 ? `aged ${v - (v % 5)} to ${v - (v % 5) + 4}` : level === 2 ? `aged ${v - (v % 10)} to ${v - (v % 10) + 9}` : v < 20 ? "under 20" : v < 60 ? "aged 20 to 59" : "60 or older";
  if (f === "job") { const field = fieldOf(v); return level === 0 || field >= FIELDS.length ? JOB_NAMES[v] : `works in ${FIELDS[field]}`; }
  if (f === "children") return v === 0 ? "no children" : level === 0 ? (v === 1 ? "1 child" : `${v} children`) : level === 1 ? (v < 3 ? "1 or 2 children" : "3 or more children") : "has children";
  if (f === "area") return level === 0 ? `lives in ${AREAS[v][0]}` : `lives in the ${SIDES[AREAS[v][1]]}`;
  const { month, date } = dateOf(v), third = Math.min(2, Math.floor((date - 1) / 10));
  return level === 0 ? `seen on ${date} ${MONTHS[month]}` : level === 1 ? `seen in ${["early", "mid", "late"][third]} ${MONTHS[month]}` : `seen in ${MONTHS[month]}`;
}
/** Everything a request says, in one line. */
export const line = (town: Town, person: number, levels: Levels) => cap(TOLD.filter((f) => levels[f] < last(f)).map((f) => say(town, person, f, levels[f])).join(", ") || "nothing at all");
export const number = (n: number) => n.toLocaleString("en-US");
export const fits = (n: number) => (n === 1 ? "patients fits" : "patients fit");

export const AGENTS = [{ name: "Exercise plan", asks: "Plan gentle exercise for" }, { name: "Ride home", asks: "Book a ride for" }, { name: "Food plan", asks: "Plan meals for" }] as const;
export const RULES: { id: Mode; name: string; short: string }[] = [
  { id: "names", name: "Remove the name", short: "Only the name is removed" },
  { id: "each", name: "Check each request", short: "Each request is checked alone" },
  { id: "budget", name: "Share one budget", short: "All requests share one budget" },
];

/** What the page says while the facts of the first request appear one by one. */
export const CAPTIONS = ["The name is gone. All 10,000 patients still fit, so nobody can be found.", "But the agent also gets facts. Everyone who does not fit sits down.", "Each fact alone is harmless.", "Together they add up."];
export type Who = "story" | "own" | "other";
/** The sentence below the facts. `row` 3 means all three requests put together. */
export function verdict(rule: Mode, row: number, n: number, least: number, who: Who, sex: number, kept: number): string {
  const one = who === "own" ? "only you" : "only one patient", small = `only ${number(n)} patients`;
  if (rule === "names") {
    if (n === 1) return who === "story" ? "Only one patient fits. The name is gone, but she can still be found. Her manager at the bus company could now read why she was in hospital." : who === "own" ? "Only you fit. The name is gone, but anyone who knows you would know it is you." : `Only one patient fits. The name is gone, but anyone who knows ${sex ? "her" : "him"} can tell who this is.`;
    return n < least ? `Only ${number(n)} patients fit. A neighbour or a colleague could work out who this is.` : `${number(n)} patients fit, so these facts do not point at one person. Make one of them more exact and see what happens.`;
  }
  if (row < 3) return `${AGENTS[row].name}: ${number(n)} patients fit, so this request may leave.`;
  if (n < least) return `Every request passed its own check. Put together, ${n === 1 ? one : small} ${n === 1 && who !== "own" ? "fits" : "fit"}.`;
  return rule === "each" ? `Put together, ${number(n)} patients still fit. This patient was lucky, because nothing in this rule makes sure of it.` : `Put together, ${number(n)} patients still fit. Which one ${who === "own" ? "are you" : "is the right one"}? These facts can't tell. The agents still get ${Math.round(kept * 100)}% of the detail they asked for.`;
}
/** Facts for the API, so that each one can be read by itself. */
export const spoken = (town: Town, person: number, levels: Levels) => Object.fromEntries(FACTS.filter((f) => levels[f] < last(f)).map((f) => [f, say(town, person, f, levels[f])])) as Partial<Record<Fact, string>>;
