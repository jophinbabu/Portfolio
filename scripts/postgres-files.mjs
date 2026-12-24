/*
  Packs the three Postgres files of PGlite for the wrong-person demo.
  Runs before every build, so the files never have to be stored in git.
*/
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = dirname(createRequire(import.meta.url).resolve("@electric-sql/pglite"));
const to = join(root, "public/demos/wrong-person/pg");

mkdirSync(to, { recursive: true });
for (const name of ["pglite.wasm", "initdb.wasm", "pglite.data"]) {
  const packed = gzipSync(readFileSync(join(from, name)), { level: 9 });
  writeFileSync(join(to, `${name}.gz`), packed);
  console.log(`postgres-files: ${name}.gz ${(packed.length / 1e6).toFixed(1)} MB`);
}
