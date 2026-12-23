import assert from "node:assert/strict";
import { test } from "node:test";
import { bodies, CLOSED, frames, REST, SHAPES, TIP } from "../src/app/demos/guilty-part/lib/crane.ts";
import { CLEAR, learn, next, plain, start, suspects, trial, worst, worth, type Reply } from "../src/app/demos/guilty-part/lib/detective.ts";
import { CAUSES, chanceOfYes, FAULTS, fits, PARTS, QUESTION_LIST, spare, STORES } from "../src/app/demos/guilty-part/lib/machine.ts";
import { at, Solid } from "../src/app/demos/guilty-part/lib/solid.ts";
import { ASKS, FAULT_NAMES, FIXES, LANGS, PART_NAMES, STORE_NAMES, UI, understand } from "../src/app/demos/guilty-part/lib/words.ts";

test("every part can be guilty, and every fault has at least three suspects", () => {
  for (const p of PARTS) assert.ok(FAULTS.some((f) => CAUSES[f][p]), p);
  for (const f of FAULTS) { assert.ok(start(f).length >= 3, f); assert.ok(start(f).every((s) => s.chance >= CLEAR), f); assert.ok(QUESTION_LIST.filter((q) => fits(q, f)).length >= 4, f); }
  for (const q of QUESTION_LIST) for (const p of PARTS) assert.ok(chanceOfYes(q, p) > 0 && chanceOfYes(q, p) < 1);
  for (const p of PARTS) { const s = spare(p); assert.ok(STORES.includes(s.store) && s.left > 0 && s.minutes >= 45); }
});

test("true answers lead to the broken part, whichever part it is", () => {
  for (const fault of FAULTS) for (const { part } of start(fault)) {
    const replies: Reply[] = [];
    for (let q = next(fault, replies); q; q = next(fault, replies)) replies.push({ question: q, answer: plain(q, part) });
    assert.equal(worst(suspects(fault, replies)).part, part, `${fault} ${part}`);
    assert.ok(replies.length <= 7);
  }
});

test("chances always add up, and no answer clears a part for ever", () => {
  for (const fault of FAULTS) for (const question of QUESTION_LIST) for (const answer of ["yes", "no", "unsure"] as const) {
    const list = learn(start(fault), { question, answer });
    assert.ok(Math.abs(list.reduce((n, s) => n + s.chance, 0) - 1) < 1e-9);
    assert.ok(list.every((s) => s.chance > 0));
    if (answer === "unsure") assert.deepEqual(list, start(fault));
    assert.ok(worth(start(fault), question) > -1e-9);
  }
  // The brake leaves after one answer and comes back after the next ones.
  const first: Reply[] = [{ question: "byHand", answer: "yes" }], brake = (r: Reply[]) => suspects("hookStuck", r).find((s) => s.part === "hoistBrake")!.chance;
  assert.ok(brake(first) < CLEAR);
  assert.ok(brake([...first, { question: "touched", answer: "no" }, { question: "alarm", answer: "no" }, { question: "twoLevers", answer: "no" }, { question: "overload", answer: "no" }, { question: "restart", answer: "no" }, { question: "turning", answer: "no" }]) > CLEAR);
});

test("the best question first beats a fixed list, and both beat no questions", () => {
  const [best, list, none] = (["best", "list", "none"] as const).map((w) => trial(w, 4000, 7, FAULTS));
  assert.ok(best.right > 0.75, String(best.right)); assert.ok(best.right > list.right + 0.02); assert.ok(list.right > none.right + 0.3);
  assert.ok(best.questions < list.questions - 1); assert.equal(none.questions, 0);
  assert.deepEqual(trial("best", 200, 3, FAULTS), trial("best", 200, 3, FAULTS));
});

test("it understands the faults in four languages, with typing mistakes, and admits when it does not", () => {
  for (const f of FAULTS) for (const text of FAULT_NAMES[f]) assert.equal(understand(text).fault, f, text);
  const said: [string, string | null][] = [
    ["hook is dropping slowly", "hookDrops"], ["the hok drops", "hookDrops"], ["cannot lift the load", "hookStuck"], ["hook wont lift", "hookStuck"], ["boom vibrates when extending", "boomShakes"], ["boom falling down", "boomSinks"],
    ["crane is very slow at noon", "slow"], ["no power, everything slow", "slow"], ["crane is not rotating", "noTurn"], ["left outrigger sinking", "legSinks"], ["display shows wrong weight", "wrongLoad"],
    ["हुक नीचे गिर रहा है", "hookDrops"], ["الذراع يهتز", "boomShakes"], ["吊钩下滑", "hookDrops"], ["hello", null], ["the coffee is cold", null], ["", null],
  ];
  for (const [text, fault] of said) assert.equal(understand(text).fault, fault, text);
});

test("no text is missing in any language", () => {
  for (const group of [PART_NAMES, FIXES, FAULT_NAMES, ASKS, STORE_NAMES, UI]) for (const [id, four] of Object.entries(group)) { assert.equal(four.length, LANGS.length, id); assert.ok(four.every((t: string) => t.trim().length), id); }
  for (const four of Object.values(ASKS)) assert.ok(/\?$/.test(four[0]) && /\?$/.test(four[1]) && /؟$/.test(four[2]) && /？$/.test(four[3]), four[0]);
});

test("solids are closed and every line has two sides", () => {
  const cube = new Solid().box([0, 0, 0], [1, 1, 1]).build();
  assert.equal(cube.pos.length / 9, 12); assert.equal(cube.line.length / 13, 12);
  for (const part of PARTS) { const { pos, line } = SHAPES[part]().solid.build(); assert.ok(pos.length > 0 && line.length > 0 && [...pos, ...line].every(Number.isFinite), part); }
  const all = bodies().map((b) => b.solid.build()), lines = all.reduce((n, b) => n + b.line.length / 13, 0), sides = all.reduce((n, b) => n + b.pos.length / 9, 0);
  assert.ok(lines < 9000 && sides < 12000, `${lines} lines, ${sides} triangles`);
});

test("the load hangs from the tip and stays above the cab when the hook drops", () => {
  const f = frames(REST, CLOSED), low = frames({ ...REST, rope: REST.rope + 1.35 }, CLOSED);
  assert.ok(Math.abs(at(f.hook, [0, 0, 0])[0] - at(f.boom3, TIP)[0]) < 1e-5);
  assert.ok(at(low.hook, [0, -3.15, 0])[1] > 2.78);
});
