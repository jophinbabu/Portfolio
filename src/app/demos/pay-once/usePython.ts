"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import recordedJson from "./lib/recorded.json";
import { keyOf } from "./lib/types.ts";
import type { Attacks, Result, Speed, Trouble } from "./lib/types.ts";

type What = "play" | "play_file" | "attack" | "find_speed";
type Ask = { type: "start"; files: Record<string, string> } | { type: "call"; id: number; what: What; args: unknown[] };
type Answer =
  | { type: "ready"; version: string }
  | { type: "failed"; error: string }
  | { type: "answer"; id: number; json?: string; error?: string };

type Recorded = { results: Record<string, Omit<Result, "why">>; why: Record<string, Result["why"]>; attacks: Omit<Attacks, "last"> };
export const RECORDED = recordedJson as unknown as Recorded;

export function recorded(troubles: Trouble[]): Result {
  const reasons = keyOf(troubles.filter((t) => t === "price" || t === "return"));
  return { ...RECORDED.results[keyOf(troubles)], why: RECORDED.why[reasons] } as Result;
}

export type Python = { phase: "loading" } | { phase: "ready"; version: string } | { phase: "failed" };

/** The two jobs run as real Python in this tab. Until it is loaded, the page shows saved answers of the same code. */
export function usePython(files: Record<string, string>) {
  const [state, setState] = useState<Python>({ phase: "loading" });
  const worker = useRef<Worker | null>(null);
  const waiting = useRef(new Map<number, { done: (json: string) => void; stop: (e: Error) => void }>());
  const next = useRef(1);

  useEffect(() => {
    let w: Worker | null = null;
    const timer = setTimeout(() => {
      if (typeof WebAssembly === "undefined" || typeof DecompressionStream === "undefined") return setState({ phase: "failed" });
      w = new Worker("/demos/pay-once/worker.mjs", { type: "module" });
      worker.current = w;
      w.onmessage = ({ data }: MessageEvent<Answer>) => {
        if (data.type === "ready") return setState({ phase: "ready", version: data.version });
        if (data.type === "failed") return setState({ phase: "failed" });
        const call = waiting.current.get(data.id);
        waiting.current.delete(data.id);
        if (data.json !== undefined) call?.done(data.json);
        else call?.stop(new Error(data.error));
      };
      w.onerror = () => setState({ phase: "failed" });
      w.postMessage({ type: "start", files } satisfies Ask);
    }, 600);
    return () => { clearTimeout(timer); w?.terminate(); worker.current = null; };
  }, [files]);

  const call = useCallback(<T,>(what: What, ...args: unknown[]) =>
    new Promise<T>((done, stop) => {
      if (!worker.current) return stop(new Error("Python is not ready"));
      const id = next.current++;
      waiting.current.set(id, { done: (json) => done(JSON.parse(json) as T), stop });
      worker.current.postMessage({ type: "call", id, what, args } satisfies Ask);
    }), []);

  const play = useCallback((troubles: Trouble[]) => call<Result>("play", troubles), [call]);
  const playFile = useCallback((text: string) => call<Result>("play_file", text), [call]);
  const attack = useCallback((first: number, count: number) => call<Attacks>("attack", first, count), [call]);
  const findSpeed = useCallback(() => call<Speed>("find_speed"), [call]);
  return { state, play, playFile, attack, findSpeed };
}
