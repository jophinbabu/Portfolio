import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, monthsWorked, readCv } from "../src/app/demos/second-look/lib/cv.ts";
import { NOW, PEOPLE, addPerson } from "../src/app/demos/second-look/lib/people.ts";
import { RULES, letter, otherWords, screen, stoppedOnlyBy, type Rule } from "../src/app/demos/second-look/lib/screen.ts";

const CUT = 70;
const who = (name: string) => PEOPLE.find((p) => p.name.startsWith(name))!;
const change = (id: string, over: Partial<Rule>) => RULES.map((r) => (r.id === id ? { ...r, ...over } : r));
const names = (rules = RULES) => PEOPLE.filter((p) => screen(p.cv, rules, CUT).shortlisted).map((p) => p.name.split(" ")[0]);

test("work time: months are counted, overlaps only once", () => {
  assert.equal(readCv("A\nDev, X, 07/2025 to 10/2026", NOW).months, 16);
  assert.equal(readCv("A\nDev, X, Jan 2024 - Dec 2026", NOW).months, 36);
  assert.equal(readCv("A\nDev, X, 2023 to 2026", NOW).months, 36);
  assert.equal(readCv("A\nDev, X, 02/2024 to present", NOW).months, 35);
  assert.equal(monthsWorked([[0, 11], [6, 17]]), 18);
  assert.equal(duration(35), "2 years 11 months");
  assert.equal(duration(0), "no dated work");
});

test("study years are not work years", () => {
  assert.equal(readCv("A\nB.Tech, Some College, 2021 to 2025\nDev, X, 01/2026 to 12/2026", NOW).months, 12);
});

test("the default shortlist", () => {
  assert.deepEqual(names(), ["Priya", "Omar", "Lena", "Yusuf", "Grace"]);
});

test("one month short is shown as one month short", () => {
  const r = screen(who("Arjun").cv, RULES, CUT);
  assert.deepEqual(r.blockedBy, ["years"]);
  assert.equal(r.findings.find((f) => f.rule === "years")!.note, "2 years 11 months, short by 1 month");
});

test("the rule that alone stops someone is named", () => {
  const stopped = (id: Rule["id"]) => stoppedOnlyBy(id, PEOPLE, RULES, CUT).map((p) => p.name.split(" ")[0]);
  assert.deepEqual(stopped("years"), ["Arjun"]);
  assert.deepEqual(stopped("native"), ["Mariam", "Daniel"]);
  assert.ok(!stopped("native").includes("Tomas"));
});

test("a different word for the same skill is found and can be accepted", () => {
  const native = RULES[0];
  assert.deepEqual(otherWords(native, PEOPLE).map((x) => [x.word, x.people.map((p) => p.name)]), [["Expo", ["Mariam Saleh"]]]);
  assert.ok(names(change("native", { words: ["React Native", "Expo"] })).includes("Mariam"));
});

test("someone just under the line gets over it when TS is read as TypeScript", () => {
  const before = screen(who("Sara").cv, RULES, CUT);
  assert.equal(before.shortlisted, false);
  assert.deepEqual(before.blockedBy, []);
  assert.ok(names(change("typescript", { words: ["TypeScript", "TS"] })).includes("Sara"));
});

test("a skill that is only listed counts half", () => {
  const f = screen(who("Daniel").cv, RULES, CUT).findings.find((x) => x.rule === "native")!;
  assert.equal(f.met, 0.5);
  assert.match(f.note, /skills list only/);
});

test("short words must match exactly", () => {
  const p = addPerson("x", "Test Person\nDeveloper, X, 01/2020 to present\nTurned reports into charts");
  assert.equal(otherWords(RULES[0], [p]).length, 0, "'turned' does not contain RN");
  assert.equal(otherWords(RULES.find((r) => r.id === "typescript")!, [p]).length, 0, "'reports' does not contain TS");
});

test("a confirmed reply counts as met", () => {
  const before = screen(who("Arjun").cv, RULES, CUT);
  const after = screen(who("Arjun").cv, RULES, CUT, new Set(["years"] as const));
  assert.equal(before.shortlisted, false);
  assert.equal(after.shortlisted, true);
  assert.ok(after.findings.find((f) => f.rule === "years")!.confirmed);
});

test("the letter gives reasons and invites an answer", () => {
  const p = who("Arjun");
  const text = letter(p.name, "Mobile developer", RULES, screen(p.cv, RULES, CUT));
  assert.match(text, /We found 4 of 5 requirements/);
  assert.match(text, /3 years of work: 2 years 11 months, short by 1 month/);
  assert.match(text, /A person will read it/);
});
