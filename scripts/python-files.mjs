/*
  Packs the Python that runs inside the pay-once demo (Pyodide, from npm).
  Runs before every build, so the files never have to be stored in git.
*/
import { createRequire } from "node:module";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = dirname(createRequire(import.meta.url).resolve("pyodide"));
const to = join(root, "public/demos/pay-once/py");

mkdirSync(to, { recursive: true });
for (const name of ["pyodide.mjs", "pyodide.asm.mjs", "python_stdlib.zip", "pyodide-lock.json"]) {
  copyFileSync(join(from, name), join(to, name));
}
const packed = gzipSync(readFileSync(join(from, "pyodide.asm.wasm")), { level: 9 });
writeFileSync(join(to, "pyodide.asm.wasm.gz"), packed);
console.log(`python-files: pyodide.asm.wasm.gz ${(packed.length / 1e6).toFixed(1)} MB`);
