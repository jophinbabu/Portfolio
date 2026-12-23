import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, kept, plan, tally, TASKS, together, trim, WAYS } from "../src/app/demos/the-shadow-stays/lib/gateway.ts";
import { build, dateOf, dayOf, EXACT, FACTS, last, matches, PEOPLE, SILENT, WIDER, type Levels } from "../src/app/demos/the-shadow-stays/lib/town.ts";
import { line, say, TOLD, verdict } from "../src/app/demos/the-shadow-stays/lib/words.ts";

const town = build(), HER = 296, size = (l: Levels, who = HER) => matches(town, who, l).length;

test("the town is the same every time and has 10,000 people", () => {
  assert.equal(town.age.length, PEOPLE); assert.deepEqual(build().job, town.job); assert.notDeepEqual(build(6).job, town.job);
});
test("every day of the year can be written and read back", () => { for (let d = 0; d < 365; d++) { const { month, date } = dateOf(d); assert.equal(dayOf(month, date), d); } });
test("a wider level never splits people who were together before", () => {
  for (const f of FACTS) for (let l = 1; l < WIDER[f].length; l++) { const group = new Map<number, number>(); for (let i = 0; i < PEOPLE; i++) { const narrow = WIDER[f][l - 1](town[f][i]), wide = WIDER[f][l](town[f][i]); if (group.has(narrow)) assert.equal(group.get(narrow), wide, `${f} level ${l}`); group.set(narrow, wide); } }
});
test("the story: 10,000, then 4,970, 204, 4 and 1", () => {
  const counts = [0, 1, 2, 3, 4, 6].map((n) => { const l = { ...SILENT }; TOLD.slice(0, n).forEach((f) => { l[f] = 0; }); return size(l); });
  assert.deepEqual(counts, [10_000, 4_970, 204, 4, 1, 1]); assert.equal(line(town, HER, EXACT), "Female, 4 children, aged 48, school bus driver, lives in School Hill, seen on 4 May");
});
test("checking each request alone lets her be found again", () => {
  const p = plan(town, HER, "each", 20); assert.deepEqual(p.map((l) => size(l)), [53, 20, 24]); assert.equal(size(together(p)), 1);
});
test("one shared budget keeps her in a crowd of 21", () => {
  const p = plan(town, HER, "budget", 20); assert.deepEqual(p.map((l) => size(l)), [418, 205, 102]); assert.equal(size(together(p)), 21);
});
test("the shared budget holds for other people and other crowd sizes too", () => {
  for (const least of [5, 10, 20, 50]) for (let i = 0; i < PEOPLE; i += 997) { const p = plan(town, i, "budget", least); assert.ok(size(together(p), i) >= least, `${i} at ${least}`); p.forEach((l, t) => assert.deepEqual(trim(TASKS[t], l), l)); }
});
test("an agent never gets a fact that it does not need", () => {
  for (const mode of ["each", "budget"] as const) plan(town, HER, mode, 20).forEach((l, t) => { const needs: Partial<Record<string, number>> = TASKS[t].needs; for (const f of FACTS) if (!needs[f]) assert.equal(l[f], last(f)); });
});
test("there are 1,440 ways to say six facts, and less detail is never worth more", () => {
  assert.equal(WAYS.length, 1_440); for (const t of TASKS) { assert.equal(kept(t, EXACT), 1); assert.equal(kept(t, SILENT), 0); for (const w of WAYS) for (const f of FACTS) if (w[f] < last(f)) assert.ok(kept(t, w) >= kept(t, { ...w, [f]: w[f] + 1 }) - 1e-9); }
});
test("one request at a time: the crowd stays big enough whatever the order is", () => {
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2, 1]]) for (let i = 0; i < PEOPLE; i += 1_999) { let said: Levels = { ...SILENT }; for (const t of order) { const a = ask(town, i, TASKS[t], said, 20); for (const f of FACTS) assert.ok(a.said[f] <= said[f]); said = a.said; assert.equal(a.people, size(said, i)); assert.ok(a.people >= 20); } }
});
test("all 10,000 patients: 9,978 alone, then 8,549, then nobody", () => {
  const [names, each, budget] = (["names", "each", "budget"] as const).map((m) => tally(town, m, 20));
  assert.equal(Math.round(names.found * PEOPLE), 9_978); assert.equal(Math.round(each.found * PEOPLE), 8_549); assert.equal(budget.found, 0); assert.equal(budget.few, 0);
  assert.deepEqual([names, each, budget].map((t) => Math.round(t.kept * 100)), [100, 88, 70]);
});
test("every level of every fact has words, and wider words never show the exact value", () => {
  for (let i = 0; i < PEOPLE; i += 211) for (const f of FACTS) for (let l = 0; l < WIDER[f].length; l++) { const s = say(town, i, f, l); assert.ok(s.length > 2 && !/undefined|NaN/.test(s), `${f} ${l}: ${s}`); if (l === last(f)) assert.match(s, /hidden$/); }
  assert.equal(say(town, HER, "age", 1), "aged 45 to 49"); assert.equal(say(town, HER, "job", 1), "works in transport"); assert.equal(say(town, HER, "children", 1), "3 or more children");
});
test("two people with the same wide value get the same words", () => {
  for (const f of FACTS) for (let l = 0; l < WIDER[f].length; l++) { const words = new Map<number, string>(); for (let i = 0; i < PEOPLE; i++) { const v = WIDER[f][l](town[f][i]), s = say(town, i, f, l); if (words.has(v)) assert.equal(words.get(v), s, `${f} ${l}`); words.set(v, s); } }
});
test("the sentence below the facts fits the number", () => {
  assert.match(verdict("names", 3, 1, 20, "story", 1, 1), /Her manager/); assert.match(verdict("names", 3, 1, 20, "other", 0, 1), /knows him/); assert.match(verdict("names", 3, 7, 20, "other", 0, 1), /^Only 7 patients fit/); assert.match(verdict("names", 3, 500, 20, "other", 0, 1), /^500 patients fit/);
  assert.match(verdict("each", 3, 1, 20, "story", 1, 0.8), /only one patient fits\.$/); assert.match(verdict("each", 3, 1, 20, "own", 1, 0.8), /only you fit\.$/); assert.match(verdict("budget", 3, 21, 20, "story", 1, 0.577), /58%/);
});
