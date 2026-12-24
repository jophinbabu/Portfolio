/*
  Starts Postgres inside this worker and answers one question at a time.
  Nothing leaves the visitor's browser.
*/
import { PGlite } from "@electric-sql/pglite";
import { check, loadBuilding } from "./engine.ts";
import type { Outcome } from "./engine.ts";

export type Ask = { base: string } | { id: number; sql?: string | null; file?: string; lint?: boolean };
export type Answer =
  | { type: "loading"; done: number; of: number }
  | { type: "ready"; version: string; ms: number }
  | { type: "failed"; error: string }
  | { type: "answer"; id: number; outcome: Outcome };

const post = (a: Answer) => (self as unknown as Worker).postMessage(a);

let base = "";
let db: PGlite;
let building: string[] = [];
let linter = "";
let parts: { data: Blob; wasm: WebAssembly.Module; initdb: WebAssembly.Module };

const text = async (path: string) => {
  const r = await fetch(base + path);
  if (!r.ok) throw new Error(`${path} did not load`);
  return r.text();
};

async function download() {
  const files = ["pg/pglite.data.gz", "pg/pglite.wasm.gz", "pg/initdb.wasm.gz"];
  const answers = await Promise.all(files.map((f) => fetch(base + f)));
  if (answers.some((r) => !r.ok || !r.body)) throw new Error("Postgres did not load");
  const of = answers.reduce((n, r) => n + Number(r.headers.get("content-length") ?? 0), 0);
  let done = 0;
  const unpacked = await Promise.all(answers.map(async (r) => {
    const counted = r.body!.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) { done += chunk.byteLength; post({ type: "loading", done, of }); out.enqueue(chunk); },
    }));
    // Some servers unpack .gz files on the way. Look at the first bytes before unpacking again.
    const raw = await new Response(counted).arrayBuffer();
    const head = new Uint8Array(raw, 0, 2);
    if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }));
  const [data, wasm, initdb] = unpacked;
  parts = {
    data: new Blob([data]),
    wasm: await WebAssembly.compile(wasm),
    initdb: await WebAssembly.compile(initdb),
  };
}

async function build() {
  db = new PGlite({ fsBundle: parts.data, pgliteWasmModule: parts.wasm, initdbWasmModule: parts.initdb });
  await db.waitReady;
  await loadBuilding(db, building);
}

async function start() {
  const [a, b, c, l] = await Promise.all([
    text("0000_supabase_stub.sql"), text("0001_building.sql"), text("0002_residents.sql"), text("splinter.sql"), download(),
  ]);
  building = [a, b, c];
  linter = l;
  const t = performance.now();
  await build();
  const { rows } = await db.query<{ v: string }>("select current_setting('server_version') as v");
  post({ type: "ready", version: rows[0].v, ms: Math.round(performance.now() - t) });
}

let started: Promise<void> | null = null;
let line: Promise<void> = Promise.resolve();

self.onmessage = (e: MessageEvent<Ask>) => {
  const ask = e.data;
  if ("base" in ask) {
    base = ask.base;
    started = start();
    started.catch((err) => post({ type: "failed", error: err instanceof Error ? err.message : String(err) }));
    return;
  }
  line = line.then(async () => {
    try {
      await started;
      const sql = ask.file ? await text(ask.file) : ask.sql ?? null;
      const outcome = await check(db, sql, ask.lint ? linter : undefined);
      if (!outcome.ok && outcome.ended) await build();
      post({ type: "answer", id: ask.id, outcome });
    } catch (err) {
      post({ type: "answer", id: ask.id, outcome: { ok: false, error: err instanceof Error ? err.message : String(err) } });
    }
  });
};
