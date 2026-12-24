/*
  Asks a real Postgres every question of the wrong-person demo and saves the
  answers. The page shows them until Postgres has started in the browser.
  The test fails when the saved answers and the live ones differ.

  node scripts/save-wrong-person.mts
*/
import { readFileSync, writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { check, loadBuilding } from "../src/app/demos/wrong-person/lib/engine.ts";
import { CHANGES, TWELVE } from "../src/app/demos/wrong-person/lib/mistakes.ts";
import { pack } from "../src/app/demos/wrong-person/lib/saved.ts";
import type { Report } from "../src/app/demos/wrong-person/lib/engine.ts";

const dir = new URL("../public/demos/wrong-person/", import.meta.url);
const read = (f: string) => readFileSync(new URL(f, dir), "utf8");

export async function askEverything() {
  const db = new PGlite();
  await loadBuilding(db, ["0000_supabase_stub.sql", "0001_building.sql", "0002_residents.sql"].map(read));
  const linter = read("splinter.sql");
  const questions: Record<string, string | null> = { none: null };
  for (const m of TWELVE) questions[m.id] = m.sql ?? read(`changes/${m.id}.sql`);
  for (const c of CHANGES) questions[`${c.id}.fix`] = read(`changes/${c.id}.fix.sql`);
  const reports: Record<string, Report> = {};
  for (const [key, sql] of Object.entries(questions)) {
    const o = await check(db, sql, linter);
    if (!o.ok) throw new Error(`${key}: ${o.error}`);
    reports[key] = o.report;
  }
  await db.close();
  return reports;
}

if (process.argv[1]?.endsWith("save-wrong-person.mts")) {
  const json = JSON.stringify(pack(await askEverything()));
  writeFileSync(new URL("../src/app/demos/wrong-person/lib/saved.json", import.meta.url), `${json}\n`);
  console.log(`saved.json ${(json.length / 1000).toFixed(0)} kB`);
}
