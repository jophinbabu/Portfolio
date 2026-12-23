import { CATALOG } from "../lib/catalog";
export const dynamic = "force-static";
/** The page in the form that AI assistants read best. */
export function GET() {
  const base = "https://jophinbabu.in/demos/does-your-agent-leak";
  return new Response(`# Does your agent leak?

> A free check for AI agents that use MCP servers. An agent can be tricked into leaking private data when one session has three powers at once: it reads private data, it reads text that strangers wrote, and it can send data out. The check finds this and splits the tools into agents that each lack one power. It writes the split as virtual MCP servers for the TrueFoundry gateway.

This is a concept demo made by Jophin Babu for TrueFoundry. It is not an official TrueFoundry page.

## Use it
- [Web page](${base}): pick servers or paste an MCP config. The config is read in the browser and never uploaded.
- MCP server: ${base}/mcp (streamable HTTP, no login). Tools: check_agent_for_leaks, list_known_servers.
- Claude Code: claude mcp add --transport http leak-check ${base}/mcp

## Rules of the check
- Any two of the three powers are safe. All three together are not.
- Reader: private data and strangers' text, no way out.
- Sender: private data and a way out, no strangers' text.
- Browser: strangers' text and a way out, no private data.
- A tool that has all three powers alone can't be fixed by a split. Limit it, or ask a person each time.

## Servers it knows
${CATALOG.map((s) => `- ${s.name} (${s.id}): ${s.tools.map((t) => t.name).join(", ")}`).join("\n")}

## Limits
- The labels come from tool names and docs, not from the code of each server.
- It is about leaks. A stranger could still make an agent change or delete something.
`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
