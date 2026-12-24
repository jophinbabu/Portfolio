"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { unpack } from "./lib/saved.ts";
import type { Packed } from "./lib/saved.ts";
import type { Outcome, Report } from "./lib/engine.ts";
import type { Answer, Ask } from "./lib/worker.ts";
import { CHANGES, TWELVE } from "./lib/mistakes.ts";
import savedJson from "./lib/saved.json";

const SAVED = savedJson as unknown as Packed;
const BASE = "/demos/wrong-person/";
/** An endless query should not freeze the page. */
const PATIENCE = 9000;

export type Status =
  | { phase: "saved" }
  | { phase: "loading"; done: number; of: number }
  | { phase: "live"; version: string; ms: number }
  | { phase: "failed"; error: string };

export type Given = { report: Report; live: boolean };

const question = (key: string): { file?: string; sql?: string | null } => {
  if (key === "none") return { sql: null };
  const small = TWELVE.find((m) => m.id === key)?.sql;
  if (small) return { sql: small };
  return CHANGES.some((c) => key === c.id || key === `${c.id}.fix`) ? { file: `changes/${key}.sql` } : { sql: null };
};

/** Saved answers first, then live ones from the Postgres in this tab. */
export function useAnswers() {
  const [status, setStatus] = useState<Status>({ phase: "saved" });
  const [live, setLive] = useState<Record<string, Report>>({});
  const worker = useRef<Worker | null>(null);
  const waiting = useRef(new Map<number, { done: (o: Outcome) => void; timer: number }>());
  const next = useRef(1);
  const asked = useRef(new Set<string>());

  const start = useCallback(() => {
    if (worker.current) return;
    if (typeof WebAssembly === "undefined" || typeof DecompressionStream === "undefined") {
      setStatus({ phase: "failed", error: "this browser is too old for it" });
      return;
    }
    const w = new Worker(new URL("./lib/worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    setStatus({ phase: "loading", done: 0, of: 0 });
    w.onmessage = (e: MessageEvent<Answer>) => {
      const a = e.data;
      if (a.type === "loading") setStatus({ phase: "loading", done: a.done, of: a.of });
      else if (a.type === "ready") setStatus({ phase: "live", version: a.version, ms: a.ms });
      else if (a.type === "failed") setStatus({ phase: "failed", error: a.error });
      else {
        const x = waiting.current.get(a.id);
        if (x) { clearTimeout(x.timer); waiting.current.delete(a.id); x.done(a.outcome); }
      }
    };
    w.onerror = () => setStatus({ phase: "failed", error: "the file did not load" });
    w.postMessage({ base: location.origin + BASE } satisfies Ask);
  }, []);

  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const t = saving ? 0 : window.setTimeout(start, 600);
    return () => { clearTimeout(t); worker.current?.terminate(); worker.current = null; };
  }, [start]);

  const send = useCallback((ask: { file?: string; sql?: string | null }) => new Promise<Outcome>((done) => {
    const id = next.current++;
    const timer = window.setTimeout(() => {
      worker.current?.terminate(); worker.current = null;
      waiting.current.forEach((x) => clearTimeout(x.timer)); waiting.current.clear();
      done({ ok: false, error: "This took longer than 9 seconds, so I stopped Postgres and started a new one." });
      start();
    }, PATIENCE);
    waiting.current.set(id, { done, timer });
    worker.current?.postMessage({ id, lint: true, ...ask } satisfies Ask);
  }), [start]);

  const phase = status.phase;
  /** Ask the live database once per question. */
  const ask = useCallback(async (key: string) => {
    if (phase !== "live" || asked.current.has(key)) return;
    asked.current.add(key);
    const o = await send(question(key));
    if (o.ok) setLive((r) => ({ ...r, [key]: o.report }));
    else asked.current.delete(key);
  }, [phase, send]);

  const get = useCallback((key: string): Given => (
    live[key] ? { report: live[key], live: true } : { report: unpack(SAVED, SAVED.reports[key] ? key : "none"), live: false }
  ), [live]);

  const own = useCallback(async (sql: string) => {
    const o = await send({ sql });
    if (o.ok) setLive((r) => ({ ...r, own: o.report }));
    return o;
  }, [send]);

  return { status, start, ask, get, own };
}
