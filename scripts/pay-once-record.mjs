/*
  Records what the two Python jobs answer, so the pay-once page has results
  before Python is loaded. Run it after a change in src/app/demos/pay-once/py.
*/
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, TROUBLES, startPython } from "./pay-once-python.mjs";

const py = await startPython();
const page = py.pyimport("page");
const results = {}, why = {};
for (let bits = 0; bits < 64; bits++) {
  const troubles = TROUBLES.filter((_, i) => bits & (1 << i));
  const { why: reasons, ...result } = JSON.parse(page.play(troubles));
  results[troubles.join("+")] = result;
  why[troubles.filter((t) => t === "price" || t === "return").join("+")] ??= reasons;
}
const { quick, careful } = JSON.parse(page.attack(0, 1000));
writeFileSync(join(ROOT, "lib/recorded.json"), JSON.stringify({ results, why, attacks: { quick, careful } }));
console.log("recorded", Object.keys(results).length, "mixes and 1000 attacks");
