import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY, readDictation, wordsToDigits } from "../src/app/demos/visit-report/lib/dictation.ts";
import { PAST, PLAN, alerts, extensionLetter, missing, outcome, summary, type Visit } from "../src/app/demos/visit-report/lib/report.ts";

const visit = (over: Partial<Visit> = {}): Visit => ({ ...PAST[5], number: 7, date: "23 Dec", pain: 3, walked: 50, addedLater: [], ...over });

test("spoken numbers", () => {
  const cases: [string, string][] = [
    ["four", "4"], ["fifty", "50"], ["thirty seven point one", "37.1"], ["ninety seven", "97"], ["one thirty over eighty", "130 over 80"],
    ["one twenty five over eighty two", "125 over 82"], ["one hundred and thirty", "130"], ["one hundred", "100"], ["one eighteen over seventy six", "118 over 76"], ["pain is zero", "pain is 0"],
  ];
  for (const [said, want] of cases) assert.equal(wordsToDigits(said), want, said);
});

test("a spoken visit fills the whole form", () => {
  const h = readDictation("Pain is four, she walked fifty metres with the frame. Blood pressure one thirty over eighty, temperature thirty seven point one, oxygen ninety seven. Exercises done, gave paracetamol, and the wound is clean.");
  assert.deepEqual(h.readings, { pain: 4, walked: 50, systolic: 130, diastolic: 80, temperature: 37.1, oxygen: 97 });
  assert.deepEqual(h.done, ["exercises", "medicine", "wound"]);
});

test("typed short notes work too", () => {
  const h = readDictation("pain 3/10, walked 55 m, bp 128/78, temp 36.9, spo2 98");
  assert.deepEqual(h.readings, { pain: 3, walked: 55, systolic: 128, diastolic: 78, temperature: 36.9, oxygen: 98 });
});

test("what was not done is not ticked", () => {
  const h = readDictation("She refused the exercises, gave her tablets");
  assert.deepEqual(h.done, ["medicine"]);
  assert.deepEqual(h.notDone, ["exercises"]);
  assert.equal(readDictation("no pain today").readings.pain, 0);
  assert.equal(readDictation("she did not walk today").readings.walked, 0);
});

test("impossible values are left empty, not guessed", () => {
  const { readings } = readDictation("pain is 40, temperature 371, oxygen 9");
  assert.deepEqual(readings, EMPTY);
  assert.deepEqual(readDictation("everything is fine").readings, EMPTY);
});

test("alerts follow the doctor's limits", () => {
  assert.deepEqual(alerts(visit(), PLAN), []);
  assert.equal(alerts(visit({ systolic: 172, diastolic: 95, temperature: 38.4, oxygen: 91 }), PLAN).length, 3);
});

test("a gap in an old visit is found", () => {
  assert.deepEqual(missing(PAST[3]), ["pain"]);
  assert.deepEqual(missing(PAST[0]), []);
});

test("the forecast decides whether to ask for more visits", () => {
  const seven = [...PAST, visit()];
  const o = outcome(seven, PLAN);
  assert.equal(o.used, 7);
  assert.equal(o.left, 3);
  assert.equal(o.needed, 8);
  assert.equal(o.extra, 5);
  assert.equal(o.title, "Ask for 5 more visits");
  assert.match(extensionLetter(seven, PLAN, true), /approval for 5 additional visits/);
  assert.equal(outcome([...PAST, visit({ walked: 100 })], PLAN).title, "Walking goal reached");
  assert.equal(outcome(PAST.map((v) => ({ ...v, walked: 20 })), PLAN).title, "No clear progress");
});

test("the summary uses the first and last known readings", () => {
  const text = summary([...PAST, visit()], PLAN);
  assert.match(text, /Pain fell from 8 out of 10 to 3 out of 10/);
  assert.match(text, /rose from 10 m to 50 m/);
});

test("the letter never claims a review that did not happen", () => {
  const seven = [...PAST, visit()];
  assert.match(extensionLetter(seven, PLAN, false), /DRAFT: waiting for review/);
  assert.doesNotMatch(extensionLetter(seven, PLAN, false), /has reviewed/);
  assert.match(extensionLetter(seven, PLAN, true), /has reviewed/);
});

test("a sudden step back goes to the doctor, not to a forecast", () => {
  assert.equal(outcome([...PAST, visit({ walked: 15, pain: 7 })], PLAN).title, "Worse than the visit before");
  assert.equal(outcome([...PAST, visit({ walked: 45, pain: 7 })], PLAN).extra, 0);
  assert.equal(outcome([...PAST, visit({ walked: null, pain: null })], PLAN).title.startsWith("Ask for"), true);
});
