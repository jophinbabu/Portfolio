/** Loads the engine, which is written in Go. See the engine folder for the source and its tests. */
export type State = {
  now: number; sold: number; lost: number;
  /** Item and whether the order was lost, one pair for each thing that a customer wanted. */
  sales: (number | boolean)[];
  doubt: number[]; silence: number[];
  /** Item, minute and whether it was broken, for each look that is done. */
  looks: (number | boolean)[];
  looking: { item: number; from: number; till: number } | null;
};
export type Engine = {
  start(seed: number, kind: number, method: number, usual: number[]): void;
  run(minute: number): State;
  pick(item: number): boolean;
  play(seed: number, kind: number, method: number, usual: number[]): [number, number, number];
  clocks(kind: number): [number[], number[]];
  spin(times: number): number;
};
type Go = { importObject: WebAssembly.Imports; run(i: WebAssembly.Instance): Promise<void> };
declare global { interface Window { Go?: new () => Go; quietShelf?: Engine } }

const BASE = "/demos/quiet-shelf";
let ready: Promise<Engine> | null = null;
export function loadEngine(): Promise<Engine> {
  ready ??= (async () => {
    if (!window.Go) await new Promise<void>((ok, no) => {
      const s = document.createElement("script");
      s.src = `${BASE}/go.js`; s.onload = () => ok(); s.onerror = () => no(new Error("The Go runtime did not load")); document.head.append(s);
    });
    const go = new window.Go!(), file = await fetch(`${BASE}/engine.wasm`);
    if (!file.ok) throw new Error("The engine did not load");
    const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), go.importObject);
    void go.run(instance);
    return window.quietShelf!;
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
