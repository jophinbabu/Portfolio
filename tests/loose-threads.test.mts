import assert from "node:assert/strict";
import { test } from "node:test";
import { CLAIMS, disagree, meeting, run, type ClaimId } from "../src/app/demos/loose-threads/lib/check.ts";
import { isApproved, log, reduce, START, status, type Action, type State } from "../src/app/demos/loose-threads/lib/review.ts";
import { allKeys, change, FIRST, key, kindOf, parse, read, SECOND, type Cell, type Room } from "../src/app/demos/loose-threads/lib/room.ts";
import { sew, wrap } from "../src/app/demos/loose-threads/lib/stitch.ts";

const all = (room: Room) => Object.fromEntries(CLAIMS.map((c) => [c.id, [run(room, c.id).holds, run(room, c.id).finding]]));
const play = (actions: Action[], s: State = START) => actions.reduce(reduce, s);
const other = (room: Room, k: ReturnType<typeof allKeys>[number], n: number): Cell => {
  const kind = kindOf(room, k), now = read(room, k);
  if (kind === "text") return `Someone else ${n}`;
  if (kind === "exit") return now === "Stays" ? "Can leave" : "Stays";
  if (kind === "score") return (Number(now) + 1 + (n % 10)) % 11;
  if (kind === "year") return 2024 + ((Number(now) - 2024 + 1 + (n % 8)) % 9);
  return n % 3 ? Number(now) + 50 * (n % 40) + 1 : 0;
};

test("three claims hold and three come apart", () => {
  assert.deepEqual(all(FIRST), {
    growth: [true, "Sales grew 14% a year"], stay: [true, "9 in 10 customers stay"], biggest: [false, "Lantern Hotels is 23% of sales"],
    locked: [false, "Only 46% is locked in past 2028"], profit: [false, "Profit is AED 9.6 million"], score: [true, "Hotels give us an NPS of 38"],
  });
  for (const c of CLAIMS) assert.equal(run(FIRST, c.id).holds, run(FIRST, c.id).finding === c.says);
});

test("the links are complete: a cell that is not linked can never change the answer", () => {
  let tried = 0;
  for (const c of CLAIMS) {
    const base = run(FIRST, c.id), linked = new Set(base.cells);
    for (const k of allKeys(FIRST)) {
      if (linked.has(k)) continue;
      for (let n = 0; n < 6; n++) {
        const now = run(change(FIRST, [{ key: k, value: other(FIRST, k, n) }]), c.id);
        assert.deepEqual([now.holds, now.finding, now.steps, now.code], [base.holds, base.finding, base.steps, base.code], `${c.id} moved with ${k}`);
        tried++;
      }
    }
  }
  assert.ok(tried > 2000);
});

test("the evidence code changes with every linked cell", () => {
  for (const c of CLAIMS) {
    const base = run(FIRST, c.id);
    for (const k of base.cells) assert.notEqual(run(change(FIRST, [{ key: k, value: other(FIRST, k, 1) }]), c.id).code, base.code, `${c.id} ignored ${k}`);
  }
});

test("a new sales file only reopens the claims that read it", () => {
  let s = play([{ do: "pull-all" }, ...CLAIMS.map((c): Action => ({ do: "approve", id: c.id, at: "10:00" }))]);
  assert.ok(CLAIMS.every((c) => isApproved(s, c.id)));
  s = reduce(s, { do: "new-file" });
  assert.deepEqual(CLAIMS.filter((c) => status(s, c.id) === "again").map((c) => c.id), ["growth", "stay", "biggest", "locked"]);
  assert.deepEqual(CLAIMS.filter((c) => isApproved(s, c.id)).map((c) => c.id), ["profit", "score"]);
  s = reduce(s, { do: "pull-all" });
  assert.deepEqual([s.seen.growth!.finding, s.seen.stay!.finding, s.seen.biggest!.finding], ["Sales grew 9% a year", "86% of customers stay", "Lantern Hotels is 25% of sales"]);
  assert.deepEqual(disagree(s.room), [{ year: "2026", files: [47400, 52000] }]);
  assert.deepEqual(disagree(FIRST), []);
});

test("an old answer cannot be approved, and putting the number back brings the approval back", () => {
  const cell = key("profit", "wages", "2026"), was = read(FIRST, cell);
  let s = play([{ do: "pull", id: "profit" }, { do: "approve", id: "profit", at: "10:00" }, { do: "edit", key: cell, value: 1 }]);
  assert.equal(status(s, "profit"), "again");
  assert.equal(reduce(s, { do: "approve", id: "profit", at: "10:05" }), s);
  s = reduce(s, { do: "edit", key: cell, value: was });
  assert.ok(isApproved(s, "profit"));
  assert.equal(reduce(START, { do: "approve", id: "growth", at: "10:00" }), START);
});

test("a repair that is not paid every year is a real one-off", () => {
  const room = change(FIRST, [{ key: key("profit", "boiler", "2025"), value: 0 }]);
  assert.equal(run(room, "profit").holds, true);
});

test("the threads meet at one owner, and come free when it is happy to stay", () => {
  assert.deepEqual(meeting(FIRST), { owner: "Lantern Hotels", facts: ["It is 23% of sales.", "It can leave if the company is sold.", "All 3 of its hotels are unhappy."] });
  const calm = change(FIRST, ["desert", "dune", "pearl"].flatMap((h) => [{ key: key("contracts", h, "exit"), value: "Stays" }, { key: key("survey", h, "score"), value: 9 }]));
  assert.equal(meeting(calm), null);
});

test("empty files give a clear answer instead of a wrong number", () => {
  const empty = change(FIRST, allKeys(FIRST).filter((k) => k.startsWith("sales/")).map((k) => ({ key: k, value: 0 })));
  for (const id of ["growth", "stay", "biggest", "locked"] as ClaimId[]) assert.deepEqual([run(empty, id).holds, run(empty, id).finding], [false, "There are no sales to check"]);
});

test("only sensible values can be typed", () => {
  assert.deepEqual([parse("money", "4,900"), parse("money", "-1"), parse("money", "x"), parse("money", ""), parse("score", "11"), parse("score", "10"), parse("year", "28"), parse("exit", "Stays"), parse("text", "a")], [4900, null, null, null, null, 10, null, "Stays", null]);
});

test("the log lists every cell behind a claim", () => {
  const s = play([{ do: "pull", id: "biggest" }, { do: "approve", id: "biggest", at: "10:00" }]), lines = log(s).split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes("contracts/desert/owner=Lantern Hotels") && lines[1].includes("Approved 10:00") && lines[1].includes(",28,"));
});

test("stitches stay inside the shape and cover it", () => {
  const inside = (x: number, y: number) => x >= 10 && x <= 50 && y >= 5 && y <= 25;
  const s = sew(inside, 60, 30, { gap: 1.5, length: 7, angle: 62 });
  assert.ok(s.every(([a, b, c, d]) => [a, c].every((x) => x > 9 && x < 51) && [b, d].every((y) => y > 4 && y < 26)));
  const thread = s.reduce((n, [a, b, c, d]) => n + Math.hypot(c - a, d - b), 0);
  assert.ok(Math.abs(thread * 1.5 - 800) < 60, String(thread * 1.5));
  assert.deepEqual(wrap("a claim that is long".split(" "), (t) => t.length, 9), ["a claim", "that is", "long"]);
  assert.equal(SECOND.length, 2);
});
