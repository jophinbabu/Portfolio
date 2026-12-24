import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { measure, MOST, perPoint, symbol } from "../src/app/demos/draw-your-key/lib/drawing.ts";
import type { Point } from "../src/app/demos/draw-your-key/lib/drawing.ts";
import { dice, draw } from "../src/app/demos/draw-your-key/lib/hand.ts";
import { checks, findWrongWord, lastPin, oneWordAway, stir, toWords, trial, twoSwapped, wallet, WORDS } from "../src/app/demos/draw-your-key/lib/phrase.ts";
import { blade, CUTS, cutAt, DEEP, edge, handle, smooth, STRIDE, TOP, wire } from "../src/app/demos/draw-your-key/lib/shape.ts";

const AREA = { x: 40, y: 40, w: 760, h: 440 }, bytes = (n: number, random: () => number) => Uint8Array.from({ length: n }, () => Math.floor(random() * 256)), hex = (s: string) => Uint8Array.from(s.match(/../g)!.map((x) => parseInt(x, 16)));
const line = (n: number, at: (i: number) => Point) => Array.from({ length: n }, (_, i) => at(i));

test("draw your key: a predictable line is worth little, a wild one reaches the limit", () => {
  const ruler = measure(draw("ruler", AREA, Math.random)); assert.ok(ruler.counted >= 128); assert.equal(ruler.bits, 0); assert.equal(ruler.guessers[ruler.best].id, "extend");
  assert.ok(measure(line(129, (i) => ({ x: 20 + i * 3.3, y: 20 + i * 2.1, t: i * 8.33 }))).bits < 16); const circle = measure(draw("circle", AREA, Math.random)); assert.ok(circle.bits < circle.counted / 2, `${circle.bits}`);
  assert.ok(measure(line(129, (i) => ({ x: 100 + [0, 9, 14, 6][i % 4], y: 100 + [0, 3, 11, 13][i % 4], t: i * 16.667 }))).bits < 16);
  for (let seed = 1; seed <= 30; seed++) { const m = measure(draw("scribble", AREA, dice(seed * 991))); assert.ok(m.bits > m.counted * 0.6 && m.bits <= m.counted, `seed ${seed}: ${m.bits} of ${m.counted}`); }
  const sample = measure(draw("sample", AREA, dice(77))); assert.ok(sample.bits >= 128);
});
test("draw your key: the meter never pays more than two bits, and nothing for touching down", () => {
  const r = dice(9); assert.ok(measure(line(600, (i) => ({ x: r() * 700, y: r() * 400, t: i * 20 + r() * 15 }))).bits <= 599 * MOST); assert.equal(measure([]).bits, 0); assert.equal(measure([{ x: 1, y: 1, t: 0, start: true }]).bits, 0);
  assert.equal(measure(line(50, (i) => ({ x: r() * 300, y: r() * 300, t: i * 200, start: true }))).points, 0); assert.equal(perPoint(200, 200), 0); assert.equal(Math.min(MOST, perPoint(0, 200)), MOST); for (let h = 1; h <= 200; h++) assert.ok(perPoint(h, 200) <= perPoint(h - 1, 200) + 1e-12);
  for (let i = 0; i < 500; i++) { const s = symbol({ x: r() * 900 - 450, y: r() * 900 - 450, t: r() * 1e6 }, { x: 0, y: 0, t: 0 }); assert.ok(Number.isInteger(s) && s >= 0 && s < 64); }
  const m = measure(draw("scribble", AREA, dice(5))); assert.equal(m.said.length, draw("scribble", AREA, dice(5)).length); assert.equal(m.said[0], true); assert.equal(m.said.filter((x, i) => x && i > 1).length, m.guessers[m.best].right + (m.guessers[m.best].id === "remember" ? 1 : 0));
});
test("draw your key: the words match all official BIP39 examples", () => {
  const all = JSON.parse(readFileSync(new URL("./data/bip39-vectors.json", import.meta.url), "utf8")) as [string, string][]; assert.equal(all.length, 24); assert.equal(WORDS.length, 2048);
  for (const [entropy, words] of all) { assert.equal(toWords(hex(entropy)).join(" "), words); assert.equal(checks(words.split(" ")), true); const p = lastPin(words.split(" ")); assert.equal(p.wants, p.has); }
  assert.equal(checks("abandon ".repeat(12).trim().split(" ")), false); assert.equal(checks(["mintlayer"]), false);
});
test("draw your key: 300 addresses are the same as from Mintlayer's own library", async () => {
  const at = createRequire(import.meta.url).resolve("@mintlayer/wasm-lib"), lib = await import("@mintlayer/wasm-lib"); lib.initSync({ module: readFileSync(at.replace("wasm_wrappers.js", "wasm_wrappers_bg.wasm")) }); const r = dice(2026), net = lib.Network.Testnet;
  for (let i = 0; i < 300; i++) { const words = toWords(bytes(i % 2 ? 16 : 32, r)), own = await wallet(words), theirs = lib.pubkey_to_pubkeyhash_address(lib.public_key_from_private_key(lib.make_receiving_address(lib.make_default_account_privkey(words.join(" "), net), 0)), net); assert.equal(own.mintlayer, theirs); }
});
test("draw your key: the Bitcoin address follows BIP84", async () => { // Checked by hand: m/84'/1'/0'/0/0 of the well-known test phrase.
  const w = await wallet("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about".split(" ")); assert.equal(w.bitcoin, "tb1q6rz28mcfaxtmd6v789l9rrlrusdprr9pqcpvkl"); assert.equal(w.mintlayer, "tmt1qx5p4r2en7c99mpmg2tz9hucxfarf4k6dyyvsahr");
});
test("draw your key: the line is stirred in and never replaces the device", () => {
  const r = dice(4), device = bytes(32, r), a = draw("scribble", AREA, dice(1)), b = a.map((p, i) => (i === 40 ? { ...p, x: p.x + 1 } : p)); const same = (x: Uint8Array, y: Uint8Array) => Buffer.from(x).equals(Buffer.from(y));
  assert.ok(same(stir(device, a), stir(device, a))); assert.ok(!same(stir(device, a), stir(device, b))); assert.ok(!same(stir(device, a), stir(bytes(32, r), a))); assert.equal(stir(device, a, 32).length, 32); assert.equal(stir(device, []).length, 16); assert.throws(() => stir(bytes(16, r), a));
});
test("draw your key: one wrong word in sixteen passes the check, with 24 words one in 256", () => {
  const r = dice(31), twelve = toWords(bytes(16, r)), long = toWords(bytes(32, r)), a = trial(twelve, 8000, r), b = trial(long, 8000, r); assert.ok(a > 400 && a < 600, `${a}`); assert.ok(b > 12 && b < 55, `${b}`);
  const list = [...oneWordAway(twelve)]; assert.ok(list.length > 1300 && list.length < 1800); for (const c of list.slice(0, 200)) { assert.ok(checks(c.words)); assert.equal(c.words.filter((w, i) => w !== twelve[i]).length, 1); }
  // Counting all of them the slow way gives the same number.
  let slow = 0; for (let at = 0; at < 2; at++) for (const w of WORDS) if (w !== twelve[at] && checks(twelve.map((x, i) => (i === at ? w : x)))) slow++; assert.equal(list.filter((c) => c.at < 2).length, slow);
});
test("draw your key: the finder repairs a wrong word and a swap, and gives up when it cannot", async () => {
  const r = dice(77), good = toWords(bytes(16, r)), home = (await wallet(good)).mintlayer, bad = [...oneWordAway(good)].find((c) => c.at === 1)!.words, f = await findWrongWord(bad, home); assert.deepEqual(f?.words, good); assert.equal(f?.at, 1); assert.equal(f?.word, good[1]); assert.equal(f?.and, undefined);
  const mixed = [...good]; [mixed[3], mixed[9]] = [mixed[9], mixed[3]]; const g = await findWrongWord(mixed, home); assert.deepEqual([g?.at, g?.and, g?.words.join(" ")], [3, 9, good.join(" ")]); assert.ok(g!.tried <= [...twoSwapped(mixed)].length + 1);
  let told = 0; assert.equal(await findWrongWord(bad, "tmt1nobody", (tried) => { told = tried; return tried < 24; }), null); assert.equal(told, 24);
});
test("draw your key: the key is cut as deep as the words say, and its parts are sound", () => {
  const depths = Array.from({ length: CUTS }, (_, i) => (i * 7 % 12) / 11); depths.forEach((d, i) => assert.ok(edge(cutAt(i), depths) <= TOP - d * DEEP + 1e-9)); for (let i = 0; i < CUTS; i++) assert.ok(Math.abs(edge(cutAt(i), depths.map((d, j) => (j === i ? d : 0))) - (TOP - depths[i] * DEEP)) < 1e-9);
  const strokes = [...draw("scribble", AREA, dice(3)).map((p, i) => ({ ...p, start: i === 0 })), { x: 300, y: 300, t: 9e3, start: true }, { x: 330, y: 310, t: 9e3 + 17 }], l = smooth(strokes, strokes.map(() => 0.5)); assert.equal(l.thin.filter(Boolean).length, 2); const h = handle(l.x, l.y); assert.ok(Math.max(...h.x) <= -0.42 + 1e-9 && Math.min(...h.x) >= -0.42 - 3.3 - 1e-9);
  for (const m of [blade(depths, 1), blade(depths, 0, 0.4), wire({ ...h, heat: l.heat, r: l.x.map(() => 0.1) })]) { assert.ok(m.data.every(Number.isFinite)); assert.equal(m.data.length % STRIDE, 0); assert.ok(m.index.every((i) => i < m.data.length / STRIDE)); for (let i = 0; i < m.data.length; i += STRIDE) { const n = Math.hypot(m.data[i + 3], m.data[i + 4], m.data[i + 5]); assert.ok(n > 0.5 && n < 1.5, `${n}`); } }
});
