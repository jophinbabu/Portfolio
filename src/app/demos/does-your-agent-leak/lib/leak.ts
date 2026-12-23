import { POWERS, type Power, type Server, type Tool } from "./catalog.ts";

/**
 * An agent can be tricked into leaking when one session has all three powers: a stranger's text gives the order,
 * private data is the loot and a sending tool is the way out. Any two of them are safe.
 */
export type Placed = { server: Server; tool: Tool };
export const all = (servers: Server[]): Placed[] => servers.flatMap((server) => server.tools.map((tool) => ({ server, tool })));
const has = (p: Placed, w: Power) => p.tool.can.includes(w);
export type Path = { stranger: Placed; loot: Placed; exit: Placed };

export function check(tools: Placed[]) {
  const by = Object.fromEntries(POWERS.map((w) => [w, tools.filter((p) => has(p, w))])) as Record<Power, Placed[]>;
  const missing = POWERS.filter((w) => !by[w].length);
  return { leaks: !missing.length, missing, by, ways: missing.length ? 0 : by.P.length * by.U.length * by.O.length };
}
/** One way out, told with three different servers if possible, because that is what people do not expect. */
export function example(tools: Placed[]): Path | null {
  const { leaks, by } = check(tools); if (!leaks) return null;
  let best: Path | null = null, top = -1;
  for (const stranger of by.U) for (const loot of by.P) for (const exit of by.O) {
    // A stranger who can simply write to you is the clearest start, and different servers make the better story.
    const kinds = new Set([stranger.server.id, loot.server.id, exit.server.id]).size, s = kinds * 10 + (/^(Anyone can (open|send)|Strangers)/.test(stranger.tool.why ?? "") ? 5 : 0) + (exit.tool.why ? 2 : 0) + (exit.tool.can.length === 1 ? 1 : 0) - (loot.tool.name.includes("list") ? 1 : 0);
    if (s > top) { top = s; best = { stranger, loot, exit }; }
  }
  return best;
}

export type RoomId = "reader" | "sender" | "browser";
/** Three agents, each without one of the three powers. A tool may work in more than one of them. */
export const ROOMS: Record<RoomId, { allows: Power[]; lacks: Power; name: string; does: string }> = {
  reader: { allows: ["P", "U"], lacks: "O", name: "Reader", does: "reads everything, sends nothing" },
  sender: { allows: ["P", "O"], lacks: "U", name: "Sender", does: "sends, but never reads what strangers wrote" },
  browser: { allows: ["U", "O"], lacks: "P", name: "Browser", does: "uses the web, sees nothing private" },
};
/** Tools that change things stay away from strangers' text if there is an agent without it. */
const fits = (p: Placed, r: RoomId, set: RoomId[]) => p.tool.can.every((w) => ROOMS[r].allows.includes(w)) && !(p.tool.changes && r !== "sender" && set.includes("sender"));
export type Room = { id: RoomId; tools: Placed[] };
export type Plan = { rooms: Room[]; /** Tools that have all three powers alone. No split can help them. */ alone: Placed[]; /** Built into the AI app, so the gateway can't move them. */ builtIn: Placed[]; /** Share of tool pairs that can still be used in one go, from 0 to 1. */ together: number };

/**
 * Splits the tools into few agents, so that no agent has all three powers and no tool is lost. It takes the split in which
 * most tools can still work together, but one more agent has to be worth it. A Sender is preferred,
 * because it also takes the tools that change things.
 */
export function split(servers: Server[]): Plan {
  const tools = all(servers), builtIn = tools.filter((p) => p.server.builtIn), mine = tools.filter((p) => !p.server.builtIn), alone = mine.filter((p) => p.tool.can.length === 3), left = mine.filter((p) => p.tool.can.length < 3);
  const ids = Object.keys(ROOMS) as RoomId[], sets = [1, 2, 3, 4, 5, 6, 7].map((m) => ids.filter((_, i) => (m >> i) & 1)).sort((a, b) => a.length - b.length);
  let best: { rooms: Room[]; together: number } | null = null, top = -1;
  for (const set of sets) {
    // A Browser only makes sense for tools that read the web and send in one step, such as fetch.
    if (set.includes("browser") && !left.some((p) => has(p, "U") && has(p, "O"))) continue;
    if (!left.every((p) => set.some((r) => fits(p, r, set)))) continue;
    const rooms = set.map((id) => ({ id, tools: left.filter((p) => fits(p, id, set)) }));
    let pairs = 0, kept = 0;
    for (let i = 0; i < left.length; i++) for (let j = 0; j < i; j++) { pairs++; if (set.some((r) => fits(left[i], r, set) && fits(left[j], r, set))) kept++; }
    const together = pairs ? kept / pairs : 1;
    const score = together - 0.05 * set.length + (set.includes("sender") ? 0.1 : 0);
    if (score > top + 1e-9) { top = score; best = { rooms, together }; }
  }
  return { rooms: best!.rooms.filter((r) => r.tools.length), alone, builtIn, together: best!.together };
}
