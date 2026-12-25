import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { ROOT, TROUBLES, startPython } from "../scripts/pay-once-python.mjs";
import { COIN, JARS, coinsFor, pileTop, readFalls } from "../src/app/demos/pay-once/lib/coins.ts";
import { SELLERS, TROUBLES as ON_PAGE, keyOf } from "../src/app/demos/pay-once/lib/types.ts";
import type { Result } from "../src/app/demos/pay-once/lib/types.ts";
import { boardText, paidAt, reply, verdict, verdictText } from "../src/app/demos/pay-once/lib/words.ts";

const recorded = JSON.parse(readFileSync(join(ROOT, "lib/recorded.json"), "utf8"));
const page = readFileSync(join(ROOT, "page.tsx"), "utf8");
const attackText = readFileSync(join(ROOT, "Attack.tsx"), "utf8");
let py: Awaited<ReturnType<typeof startPython>>;
const ask = (what: string, ...args: unknown[]) => JSON.parse(py.pyimport("page")[what](...args.map((a) => (Array.isArray(a) ? py.toPy(a) : a))));

before(async () => { py = await startPython(); });

test("all Python tests pass in the same Python that the page uses", () => {
  const [run, bad, log] = py.runPython(`
import io, unittest, warnings
warnings.simplefilter("ignore")
out = io.StringIO()
result = unittest.TextTestRunner(stream=out).run(unittest.defaultTestLoader.loadTestsFromName("test_jobs"))
[result.testsRun, len(result.failures) + len(result.errors), out.getvalue()]
`).toJs();
  assert.equal(bad, 0, log);
  assert.ok(run >= 16);
});

test("the saved answers are what Python answers now", () => {
  for (let bits = 0; bits < 64; bits++) {
    const troubles = TROUBLES.filter((_, i) => bits & (1 << i));
    const { why, ...result } = ask("play", troubles);
    const key = keyOf(troubles);
    assert.deepEqual(result, recorded.results[key], key);
    assert.deepEqual(why, recorded.why[keyOf(troubles.filter((t) => t === "price" || t === "return"))], key);
  }
  const { quick, careful } = ask("attack", 0, 1000);
  assert.deepEqual({ quick, careful }, recorded.attacks);
});

test("the numbers in the text are true", () => {
  const right = { quick: 0, careful: 0 };
  for (const r of Object.values(recorded.results) as Result[]) {
    for (const side of ["quick", "careful"] as const) if (verdictText(verdict(r[side].paid, r.wanted!)) === "Every seller got the right amount") right[side]++;
  }
  assert.deepEqual([Object.keys(recorded.results).length, right.careful, right.quick], [64, 64, 2]);
  assert.match(page, /All 64 mixes of the six troubles/);
  assert.match(page, /The quick version is right in two of them/);
  const [tricks, bugs] = py.runPython(`
import inspect, re, world, test_jobs
[len(world.TRICKS), len(re.findall(r'^            \\((?:"|\\')', inspect.getsource(test_jobs.Attacks.test_every_bug_i_put_in_is_found), re.M))]
`).toJs();
  assert.deepEqual([tricks, bugs], [14, 10]);
  assert.match(attackText, /up to four of fourteen tricks/);
  assert.match(page, /I put ten bugs/);
  assert.ok(!recorded.attacks.careful.includes("0"));
});

test("page and Python use the same names", () => {
  assert.deepEqual(ON_PAGE.map((t) => t.id), TROUBLES);
  assert.deepEqual(py.runPython("import world; list(world.TROUBLES)").toJs(), TROUBLES);
  assert.deepEqual(py.runPython("list(world.SELLERS)").toJs(), [...SELLERS]);
});

test("the story ends with the amounts that Python counted", () => {
  for (const r of Object.values(recorded.results) as Result[]) {
    for (const side of ["quick", "careful"] as const) {
      const { story, paid } = r[side];
      assert.deepEqual(paidAt(story, { run: story.length - 1, sent: 99 }), paid);
      for (const [i, run] of story.entries()) assert.ok(boardText(run, i, story.length).length > 8);
    }
  }
});

test("the answer for support adds up", () => {
  const { why } = ask("play", ["price", "return"]);
  const toy = reply("toy shop", why["toy shop"]);
  assert.match(toy, /payout this week is AED 396\.23/);
  assert.match(toy, /Order 3902 \(wooden train\).*AED 149\.27 was taken/);
  assert.match(reply("kettle shop", why["kettle shop"]), /Order 4102 is not in this payout, because the price is missing/);
  assert.doesNotMatch(reply("lamp shop", why["lamp shop"]), /4102|undefined|NaN/);
});

test("a broken file from a visitor gets an answer, never a wrong transfer", () => {
  for (const text of ["", "\n\n", ",,,", "x", "4101", '"', "4101,sale,lamp shop,A,1e9,15,1", "1,sale,toy shop,x,10.00,abc,1", "é,return,toy shop"]) {
    const { careful } = ask("play_file", text) as Result;
    assert.ok(careful.story.length > 0, text);
    assert.ok(Object.values(careful.paid).every((p) => p === 0), text);
  }
});

test("the coins file fits its description", () => {
  const file = readFileSync(join(ROOT, "../../../../public/demos/pay-once/coins.bin"));
  const falls = readFalls(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
  assert.equal(falls.length, 3);
  falls.forEach(({ falls: list, data }, j) => {
    assert.equal(list.length, JARS[j].n);
    for (const [i, fall] of list.entries()) {
      assert.ok(fall.keys > 1 && fall.from + fall.keys * 7 <= data.length);
      assert.ok(fall.moved.every((m) => m.coin < i));
    }
    // Every coin a seller should get ends inside the jar.
    const owed = coinsFor([39626, 22911, 54550][j], j);
    for (const fall of list.slice(0, owed)) {
      const at = fall.from + (fall.keys - 1) * 7;
      assert.ok(Math.hypot(data[at], data[at + 2]) / 8000 < JARS[j].r + COIN.r / 2, `jar ${j}`);
    }
    assert.ok(pileTop(j, owed) < JARS[j].h);
  });
  assert.ok(statSync(join(ROOT, "../../../../public/demos/pay-once/coins.bin")).size < 300_000);
});
