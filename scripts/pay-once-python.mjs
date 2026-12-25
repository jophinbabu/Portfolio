/* Starts the same Python in Node that the pay-once page starts in the browser. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../src/app/demos/pay-once");
export const TROUBLES = ["twice", "cut", "price", "empty", "repeat", "return"];
export const FILES = ["money.py", "quick.py", "careful.py", "world.py", "page.py", "test_jobs.py"];

export async function startPython() {
  const indexURL = dirname(createRequire(import.meta.url).resolve("pyodide")) + "/";
  const py = await loadPyodide({ indexURL });
  for (const name of FILES) py.FS.writeFile(`/home/pyodide/${name}`, readFileSync(join(ROOT, "py", name)));
  return py;
}
