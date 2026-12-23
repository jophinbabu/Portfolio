import { tally, type Mode, type Tally } from "./gateway";
import { build } from "./town";
export type Answer = { least: number; mode: Mode; tally: Tally };
/** Counts the three rules for all 10,000 patients, away from the page, so that nothing stops moving. */
const town = build();
self.onmessage = (e: MessageEvent<number>) => { for (const mode of ["names", "each", "budget"] as const) self.postMessage({ least: e.data, mode, tally: tally(town, mode, e.data) } satisfies Answer); };
