import { CALLS, open } from "./calls.ts";
import type { Call } from "./calls.ts";
import { check, stops } from "./check.ts";
import type { Case, Finding } from "./check.ts";
import { hide } from "./hide.ts";
import { write } from "./hl7.ts";

/** What the page says about a call. The cause comes from the check, not from a script. */
export type Answer = { found: Finding | null; before: Case | null; after: Case | null };
export function solve(call: Call): Answer { const before = open(call), found = before ? (stops(check(before))[0] ?? null) : null; return { found, before, after: before && found?.repair ? found.repair.run(before) : null }; }
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const kind = (c: Call) => (c.id === "x-ray" ? "picture" : c.id === "discharge" ? "discharge" : "result");

/** A note for the company behind the other system. No patient can be recognized in it. */
export function vendorNote(call: Call, a: Answer): string {
  if (!a.before || !a.found) return `Hello,\n\nthe lab results have stopped. It began ${call.since}. No error message came, and ${call.behind} results are waiting on your side.\n\nPlease check the connection from the lab system to the hospital system, and tell us what stopped it.\n\nThank you`;
  const f = a.found; return `Hello,\n\n${count(call.behind + 1, "message")} could not be delivered. It began ${call.since}.\n\nWhat is wrong: ${f.title} (${f.at}).\nWhat has to change: ${f.fix}\n\nHere is one of them. The patient and the staff in it are not real, all names and personal numbers are replaced:\n\n${write(hide(a.before.message))}\n\nCan you tell us when this will be changed? We are happy to test it with you.\n\nThank you`;
}
export { CALLS };
