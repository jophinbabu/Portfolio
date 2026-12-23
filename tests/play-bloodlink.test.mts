import assert from "node:assert/strict";
import { test } from "node:test";
import { DONORS, fits, judge, PARTS, refuse, WARDS, type Abo, type Group } from "../src/app/play/bloodlink/lib/rules.ts";

const all: Group[] = (["O", "A", "B", "AB"] as Abo[]).flatMap((abo) => [{ abo, rh: true }, { abo, rh: false }]);
const count = (part: "red" | "plasma", abo: Abo, rh: boolean) => all.filter((p) => fits(part, { abo, rh }, p)).length;

test("red cells follow the ABO and Rh table", () => {
  assert.equal(count("red", "O", false), 8);
  assert.equal(count("red", "O", true), 4);
  assert.equal(count("red", "A", false), 4);
  assert.equal(count("red", "A", true), 2);
  assert.equal(count("red", "AB", false), 2);
  assert.equal(count("red", "AB", true), 1);
});
test("plasma runs the other way", () => {
  assert.equal(count("plasma", "AB", true), 8);
  assert.equal(count("plasma", "A", true), 4);
  assert.equal(count("plasma", "O", true), 2);
});
test("an unknown group only gets O negative red cells or AB plasma", () => {
  assert.deepEqual(all.filter((d) => fits("red", d, null)).map((d) => d.abo + d.rh), ["Ofalse"]);
  assert.ok(all.filter((d) => fits("plasma", d, null)).every((d) => d.abo === "AB"));
});
test("two donors can give today and two cannot", () => {
  assert.deepEqual(DONORS.filter((d) => !refuse(d)).map((d) => d.id), ["anil", "fathima"]);
  assert.equal(refuse(DONORS[1])?.field, "hb");
  assert.match(refuse(DONORS[2])!.text, /50 to go/);
});
test("every bag has exactly one right patient, and at least one mistake to try", () => {
  for (const d of DONORS.filter((x) => !refuse(x))) for (const { id } of PARTS) {
    const list = WARDS[d.id][id], kinds = list.map((p) => judge(id, d.group, p, list).kind);
    assert.equal(kinds.filter((k) => k === "fits").length, 1, `${d.id} ${id}`);
    assert.ok(kinds.some((k) => k !== "fits"));
  }
});
test("cells clump only when the match is stopped", () => {
  for (const d of DONORS.filter((x) => !refuse(x))) for (const { id } of PARTS) for (const p of WARDS[d.id][id]) {
    const v = judge(id, d.group, p, WARDS[d.id][id]);
    assert.equal(v.clumps, v.kind === "stop");
  }
});
