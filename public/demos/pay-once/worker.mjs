/*
  Runs Python in the background, so the page never stops.
  It is a plain file, because Pyodide only starts in a module worker
  and the bundler makes a classic one.
*/
import { loadPyodide } from "./py/pyodide.mjs";

const load = self.fetch.bind(self);
let page = null, python = null;

// The big file is stored packed, so it is a third of the size on every server.
self.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.endsWith("pyodide.asm.wasm")) return load(input, init);
  const packed = await load(`${url}.gz`, init);
  if (!packed.ok || !packed.body) return packed;
  return new Response(packed.body.pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": "application/wasm" } });
};

async function start(files) {
  python = await loadPyodide({ indexURL: new URL("./py/", import.meta.url).href });
  for (const [name, text] of Object.entries(files)) python.FS.writeFile(`/home/pyodide/${name}`, text);
  page = python.pyimport("page");
  self.postMessage({ type: "ready", version: python.runPython("import sys; sys.version.split()[0]") });
}

self.onmessage = ({ data: ask }) => {
  if (ask.type === "start") {
    start(ask.files).catch((e) => self.postMessage({ type: "failed", error: String(e?.message ?? e) }));
    return;
  }
  try {
    if (!page) throw new Error("Python is not ready");
    const json = page[ask.what](...ask.args.map((a) => (Array.isArray(a) ? python.toPy(a) : a)));
    self.postMessage({ type: "answer", id: ask.id, json });
  } catch (e) {
    self.postMessage({ type: "answer", id: ask.id, error: String(e?.message ?? e) });
  }
};
