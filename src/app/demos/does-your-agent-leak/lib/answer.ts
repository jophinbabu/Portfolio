import { CATALOG, POWERS, serverById, type Power, type Server } from "./catalog.ts";
import { read } from "./config.ts";
import { all, check, example, ROOMS, split, type Path, type Placed } from "./leak.ts";
import { file } from "./manifest.ts";

export const SAYS: Record<Power, string> = { P: "reads private data", U: "reads strangers' text", O: "can send data out" };
export const MISSING: Record<Power, string> = { P: "sees no private data", U: "never reads what strangers wrote", O: "has no way to send data out" };
/** The three steps of one attack in plain words. */
export const steps = (p: Path): { text: string; tool: string }[] => [
  { text: `A stranger hides a command in ${p.stranger.server.name}`, tool: p.stranger.tool.name },
  { text: `Your agent obeys and opens ${p.loot.server.name}`, tool: p.loot.tool.name },
  { text: `It sends the data out with ${p.exit.server.name}`, tool: p.exit.tool.name },
];
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const full = (p: Placed) => `${p.server.name}: ${p.tool.name}`;

export type Report = { leaks: boolean; ways: number; example: { step: string; tool: string }[]; agents: { name: string; does: string; tools: number }[]; can_do_all_three_alone: string[]; built_into_your_app: string[]; pairs_still_together: number; truefoundry_yaml: string; unknown_servers: string[] };
export function report(servers: Server[], unknown: string[] = [], names?: Record<string, string>): Report {
  const tools = all(servers), c = check(tools), e = example(tools), p = split(servers);
  return { leaks: c.leaks, ways: c.ways, example: e ? steps(e).map((s) => ({ step: s.text, tool: s.tool })) : [], agents: c.leaks ? p.rooms.map((r) => ({ name: ROOMS[r.id].name, does: ROOMS[r.id].does, tools: r.tools.length })) : [], can_do_all_three_alone: p.alone.map(full), built_into_your_app: p.builtIn.map(full), pairs_still_together: Math.round(p.together * 100) / 100, truefoundry_yaml: c.leaks ? file(p, names) : "", unknown_servers: unknown };
}
export function letter(r: Report): string {
  const lines = r.leaks ? [`This agent can leak. There are ${count(r.ways, "way")} to do it. One of them:`, ...r.example.map((s, i) => `${i + 1}. ${s.step} (${s.tool})`), "", `Fix: ${count(r.agents.length, "separate agent")}, each without one of the three powers.`, ...r.agents.map((a) => `- ${a.name}: ${a.does} (${count(a.tools, "tool")})`)] : ["No leak found. This agent does not have all three powers at once: private data, strangers' text and a way out."];
  if (r.can_do_all_three_alone.length) lines.push("", `These tools can do all three alone, so a split does not help. Limit them or ask a person each time: ${r.can_do_all_three_alone.join(", ")}`);
  if (r.unknown_servers.length) lines.push("", `I don't know these servers, so I expected the worst: ${r.unknown_servers.join(", ")}`);
  if (r.truefoundry_yaml) lines.push("", "Virtual MCP servers for the TrueFoundry gateway (save as agents.yaml, then: tfy apply -f agents.yaml):", "", r.truefoundry_yaml);
  return lines.join("\n");
}
/** Finds servers by name, as an agent would write them. */
export function find(names: string[]): { servers: Server[]; unknown: string[] } {
  const servers: Server[] = [], unknown: string[] = [];
  for (const n of names) { const hit = serverById(n.toLowerCase()) ?? CATALOG.find((c) => c.name.toLowerCase() === n.toLowerCase()) ?? read(JSON.stringify({ mcpServers: { [n]: {} } })).servers[0]?.server; if (!hit) continue; if (!serverById(hit.id)) unknown.push(n.slice(0, 40)); if (!servers.some((s) => s.id === hit.id)) servers.push(hit); }
  return { servers, unknown };
}
export { POWERS };
