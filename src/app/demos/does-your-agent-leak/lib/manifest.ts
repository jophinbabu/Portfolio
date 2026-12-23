import { name } from "./config.ts";
import { ROOMS, type Plan, type Room } from "./leak.ts";

export type Manifest = { name: string; type: "mcp-server/virtual"; description: string; servers: { name: string; tool_slug: string; enabled_tools: string[] }[] };
/** One virtual MCP server for each agent. The field names follow the TrueFoundry docs of December 2026. */
export function manifest(room: Room, prefix = "safe", names: Record<string, string> = {}): Manifest {
  const servers = new Map<string, string[]>(); room.tools.forEach((p) => servers.set(p.server.id, [...(servers.get(p.server.id) ?? []), p.tool.name]));
  const { name: title, does } = ROOMS[room.id];
  return { name: name(`${prefix}-${room.id}`), type: "mcp-server/virtual", description: `${title}: ${does}.`, servers: [...servers].map(([id, tools]) => ({ name: name(names[id] ?? id), tool_slug: name(id).slice(0, 16).replace(/-+$/, ""), enabled_tools: tools })) };
}
const text = (s: string) => (/^[\w][\w ,./()'-]*$/.test(s) && !/^(true|false|null|yes|no|on|off|\d.*)$/i.test(s) ? s : JSON.stringify(s));
export const yaml = (m: Manifest) => [`name: ${m.name}`, `type: ${m.type}`, `description: ${JSON.stringify(m.description)}`, "servers:", ...m.servers.flatMap((s) => [`  - name: ${s.name}`, `    tool_slug: ${s.tool_slug}`, "    enabled_tools:", ...s.enabled_tools.map((t) => `      - ${text(t)}`)])].join("\n");
export const file = (plan: Plan, names?: Record<string, string>) => plan.rooms.map((r) => yaml(manifest(r, "safe", names))).join("\n---\n");
