import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { runInThisContext } from "node:vm";
import { BAYS, GOODS, METHODS, oneIn, time, USUAL } from "../src/app/demos/quiet-shelf/lib/store.ts";
import type { Engine } from "../src/app/demos/quiet-shelf/lib/engine.ts";

const root = new URL("..", import.meta.url), file = (path: string) => readFileSync(new URL(path, root));
let engine: Engine;

// The engine itself has its own tests in Go. These check the built file and the page's side of the bridge.
before(async () => {
  runInThisContext(file("public/demos/quiet-shelf/go.js").toString());
  const world = globalThis as unknown as { Go: new () => { importObject: WebAssembly.Imports; run(i: WebAssembly.Instance): Promise<void> }; quietShelf: Engine };
  const go = new world.Go(), { instance } = await WebAssembly.instantiate(file("public/demos/quiet-shelf/engine.wasm"), go.importObject);
  void go.run(instance);
  engine = world.quietShelf;
});

test("sixty different items fill four racks without a gap", () => {
  assert.equal(new Set(GOODS.map((g) => g.name)).size, 60);
  assert.equal(new Set(GOODS.map((g) => `${g.rack} ${g.bay} ${g.level}`)).size, 4 * 3 * BAYS);
  assert.ok(USUAL.every((u) => u > 0));
  assert.equal(oneIn(0), 20);
  assert.deepEqual([time(0), time(74.9), time(360), time(400)], ["18:00", "19:14", "00:00", "00:00"]);
});

test("the first evening on the page goes as it was chosen: laban breaks early and is found", () => {
  engine.start(801, 0, METHODS.store, USUAL);
  const end = engine.run(360);
  assert.equal(GOODS[end.looks[0] as number].name, "Laban");
  assert.ok((end.looks[1] as number) < 90 && end.looks[2] === true);
  assert.equal(end.lost, engine.play(801, 0, METHODS.store, USUAL)[0]);
});

test("small steps and one big step give the same evening", () => {
  engine.start(801, 1, METHODS.minutes, USUAL);
  let sales = 0, state = engine.run(0);
  for (let m = 0; m <= 360.5; m += 0.9) { state = engine.run(m); sales += state.sales.length / 2; }
  state = engine.run(360); sales += state.sales.length / 2;
  assert.equal(sales, state.sold + state.lost);
  assert.deepEqual([state.lost, state.looks.filter((_, i) => i % 3 === 2 && !state.looks[i]).length], [engine.play(801, 1, METHODS.minutes, USUAL)[0], engine.play(801, 1, METHODS.minutes, USUAL)[2]]);
});

test("a person can pick a crate, but only one at a time", () => {
  engine.start(801, 0, METHODS.me, USUAL);
  engine.run(70);
  assert.equal(engine.pick(0), true);
  assert.equal(engine.pick(1), false);
  const later = engine.run(81);
  assert.deepEqual([later.looks[0], later.looks[2], later.looking], [0, true, null]);
});

test("the numbers in the text hold: counting sales wins on odd evenings and ties on usual ones", () => {
  const mean = (kind: number, method: number) => { const sum = [0, 0]; for (let s = 1; s <= 100; s++) { const [lost, , needless] = engine.play(s, kind, method, USUAL); sum[0] += lost / 100; sum[1] += needless / 100; } return sum; };
  for (const kind of [0, 1, 2]) {
    const [store, minutes, hours, nobody] = [METHODS.store, METHODS.minutes, METHODS.hours, METHODS.nobody].map((m) => mean(kind, m));
    assert.ok(store[0] < hours[0] && store[0] < nobody[0] * 0.6 && store[1] < 1);
    if (kind) assert.ok(store[0] < minutes[0] * 0.9); else assert.ok(Math.abs(store[0] - minutes[0]) < 3);
    if (kind === 1) assert.ok(minutes[1] > store[1] * 5);
  }
});

test("the real sales stand still at sunset while the forecast goes on", () => {
  const [forecast, real] = engine.clocks(1);
  assert.equal(forecast.length, 73);
  assert.ok(forecast[12] - forecast[5] > 140 && real[12] - real[5] < 6);
});

test("the code on the page is the code of the engine", () => {
  const page = file("src/app/demos/quiet-shelf/Trial.tsx").toString(), code = page.match(/const CODE = `([^`]+)`/)![1];
  assert.ok(file("src/app/demos/quiet-shelf/engine/watch.go").toString().includes(code));
});
