import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { check, loadBuilding, noticedBy } from "../src/app/demos/wrong-person/lib/engine.ts";
import type { Report } from "../src/app/demos/wrong-person/lib/engine.ts";
import { PEOPLE } from "../src/app/demos/wrong-person/lib/house.ts";
import { CHANGES, TWELVE, bestPairs, caught } from "../src/app/demos/wrong-person/lib/mistakes.ts";
import { pack, unpack } from "../src/app/demos/wrong-person/lib/saved.ts";
import { compare, trouble, windowsFor } from "../src/app/demos/wrong-person/lib/words.ts";
import { askEverything } from "../scripts/save-wrong-person.mts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = join(root, "public/demos/wrong-person");
const read = (f: string) => readFileSync(join(dir, f), "utf8");

let reports: Record<string, Report>;
let db: PGlite;
before(async () => {
  reports = await askEverything();
  db = new PGlite();
  await loadBuilding(db, ["0000_supabase_stub.sql", "0001_building.sql", "0002_residents.sql"].map(read));
});
after(() => db.close());

test("the building is right before any change, for all seven people", () => {
  assert.deepEqual(reports.none.findings, []);
  assert.deepEqual(reports.none.advisories, []);
  assert.equal(windowsFor(reports.none, "amira").filter((w) => w.open === 1).length, 48);
  assert.equal(windowsFor(reports.none, "nobody").filter((w) => w.open > 0).length, 0);
  assert.equal(windowsFor(reports.none, "lena").filter((w) => w.open === 1).length, 18);
});

test("all twelve mistakes are found, and all six fixes are clean", () => {
  assert.equal(TWELVE.length, 12);
  for (const m of TWELVE) assert.ok(noticedBy(reports[m.id]).length > 0, m.id);
  for (const c of CHANGES) {
    const fixed = reports[`${c.id}.fix`];
    assert.deepEqual(fixed.findings, [], c.id);
    assert.deepEqual(fixed.advisories, [], c.id);
    assert.ok(noticedBy(reports[c.id]).includes(c.show), `${c.id} shows a person who has a problem`);
    assert.notEqual(trouble(reports[c.id], c.show), "");
  }
});

test("the stories on the page are what Postgres says", () => {
  const rows = (id: string, who: string, table: string) => reports[id].findings.filter((f) => f.who === who && f.table === table).flatMap((f) => f.rows);
  assert.deepEqual(new Set(rows("agent-papers", "sara", "documents").map((r) => r.kind)), new Set(["passport", "contract"]));
  assert.deepEqual(rows("rent-history", "daniel", "rent_payments").map((r) => r.amount), [7500, 7500, 7500]);
  assert.ok(reports["job-done"].findings.some((f) => f.who === "imran" && f.how === "change" && f.column === "price"));
  assert.ok(reports["job-done"].findings.some((f) => f.who === "imran" && f.how === "change" && f.column === "flat_id"));
  assert.ok(reports["office-role"].findings.every((f) => f.profile));
  assert.equal(windowsFor(reports["office-role"], "daniel").filter((w) => w.open === 1).length, 48);
  assert.equal(windowsFor(reports.statement, "priya").filter((w) => w.wrong).length, 8);
  assert.ok(["read", "change", "delete", "add"].every((how) => reports["repair-photos"].findings.some((f) => f.who === "nobody" && f.how === how)));
});

test("Supabase's linter warns about two of the six", () => {
  assert.deepEqual(CHANGES.filter((c) => reports[c.id].advisories.length).map((c) => c.id), ["statement", "repair-photos"]);
});

test("owner and tenant find six, the best two find eight", () => {
  const noticed = Object.fromEntries(TWELVE.map((m) => [m.id, noticedBy(reports[m.id])]));
  const ids = PEOPLE.map((p) => p.id);
  assert.equal(caught(noticed, ["lena", "priya"]), 6);
  assert.equal(caught(noticed, ids), 12);
  assert.deepEqual(bestPairs(noticed, ids), { top: 8, pairs: [["daniel", "sara"], ["daniel", "imran"]] });
});

test("the saved answers are the live answers", () => {
  const saved = JSON.parse(readFileSync(join(root, "src/app/demos/wrong-person/lib/saved.json"), "utf8"));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(pack(reports))));
  for (const id of ["none", ...TWELVE.map((m) => m.id)]) for (const p of PEOPLE) {
    const small = (r: Report) => windowsFor(r, p.id).map((w) => [w.open, w.wrong, w.extra, w.changes, w.missing]);
    assert.deepEqual(small(unpack(saved, id)), small(reports[id]), `${id} as ${p.name}`);
  }
});

test("a check leaves the building as it was", async () => {
  const size = async () => (await db.query("select (select count(*) from repair_jobs) j, (select sum(price) from repair_jobs) p, to_regclass('repair_photos') t")).rows[0];
  const was = await size();
  assert.ok((await check(db, read("changes/repair-photos.sql"))).ok);
  assert.deepEqual(await size(), was);
});

test("a rule that is too strict is found as well", async () => {
  const o = await check(db, 'drop policy "read messages" on messages;');
  assert.ok(o.ok);
  assert.deepEqual(noticedBy(o.report), ["lena", "priya", "daniel", "amira"]);
  assert.ok(o.report.findings.every((f) => f.wrong === "shut"));
  assert.match(trouble(o.report, "priya"), /no longer sees 2/);
});

test("your own SQL: errors come from Postgres, and COMMIT is refused", async () => {
  const wrong = await check(db, "select nope");
  assert.deepEqual(wrong, { ok: false, error: 'column "nope" does not exist' });
  const loop = await check(db, "create policy again on tenancies for select to authenticated using (exists (select 1 from tenancies));");
  assert.ok(!loop.ok && /infinite recursion/.test(loop.error));
  const ended = await check(db, "commit;");
  assert.ok(!ended.ok && ended.ended);
});

test("the difference between two files", () => {
  assert.deepEqual(compare("a\nb\nc", "a\nx\nc").map((l) => l.mark + l.text), ["a", "oldb", "newx", "c"]);
});

test("who-can-see.mjs writes a list, stays quiet, then names the person", () => {
  const home = mkdtempSync(join(tmpdir(), "who-can-see-"));
  try {
    mkdirSync(join(home, "supabase/migrations"), { recursive: true });
    symlinkSync(join(root, "node_modules"), join(home, "node_modules"), "junction");
    writeFileSync(join(home, "package.json"), "{}");
    copyFileSync(join(dir, "0001_building.sql"), join(home, "supabase/migrations/0001.sql"));
    copyFileSync(join(dir, "0002_residents.sql"), join(home, "supabase/seed.sql"));
    writeFileSync(join(home, "people.json"), JSON.stringify({
      "not logged in": null,
      ...Object.fromEntries(PEOPLE.filter((p) => p.uid).map((p) => [p.name, { sub: p.uid, ...(p.office ? { app_metadata: { role: "office" } } : {}) }])),
      "Daniel, edited profile": { sub: PEOPLE.find((p) => p.id === "daniel")!.uid, user_metadata: { role: "office" } },
    }));
    const run = (...more: string[]) => {
      const r = spawnSync(process.execPath, [join(dir, "who-can-see.mjs"), ...more], { cwd: home, encoding: "utf8" });
      return { code: r.status, text: r.stdout + r.stderr };
    };
    assert.equal(run().code, 2, "asks for a first run");
    assert.equal(run("--write").code, 0);
    assert.equal(run().code, 0);
    const change = (id: string) => { copyFileSync(join(dir, `changes/${id}.sql`), join(home, "supabase/migrations/0003.sql")); return run(); };
    const rent = change("rent-history");
    assert.equal(rent.code, 1);
    assert.match(rent.text, /OPENED {2}Daniel can read rent_payments: 4 rows before, 7 now/);
    assert.equal(change("rent-history.fix").code, 0);
    assert.match(change("office-role").text, /OPENED {2}Daniel, edited profile can read rent_payments: 4 rows before, 56 now/);
    assert.match(change("repair-photos").text, /UNCHECKED {2}repair_photos has no rows/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
