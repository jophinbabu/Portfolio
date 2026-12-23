import { find, letter, report } from "../lib/answer";
import { CATALOG } from "../lib/catalog";

/**
 * The same check as an MCP server, so that an AI agent can ask about its own tools. It keeps no state and stores nothing.
 * It speaks the 2026-07-28 version of the protocol, and the older ones that still begin with `initialize`.
 */
const NEW = "2026-07-28", OLD = ["2025-11-25", "2025-06-18", "2025-03-26"], INFO = { name: "does-your-agent-leak", title: "Does your agent leak?", version: "1.0.0" }, VERSION = "io.modelcontextprotocol/protocolVersion";
const HEADERS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id", "Cache-Control": "no-store" };
const TOOLS = [
  {
    name: "check_agent_for_leaks", title: "Check an agent for leaks",
    description: "Tells whether an AI agent can be tricked into leaking private data, because its MCP servers together read private data, read text from strangers and can send data out. Returns one example attack, a split into safe agents and the TrueFoundry YAML for it. Send only the names of the servers, never keys or whole config files.",
    inputSchema: { type: "object", properties: { servers: { type: "array", items: { type: "string", maxLength: 80 }, minItems: 1, maxItems: 40, description: "Names of the MCP servers of one agent, for example github, postgres, slack. Add app-web for built-in web access and app-terminal for a built-in terminal." } }, required: ["servers"], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  { name: "list_known_servers", title: "List known servers", description: "Lists the MCP servers and tools that this check knows, with what each tool can do.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
];
type Call = { jsonrpc?: unknown; id?: string | number | null; method?: unknown; params?: Record<string, unknown> };
const send = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });
const fail = (id: Call["id"], code: number, message: string, status = 200, data?: unknown) => send({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);

function run(name: unknown, args: unknown): { content: { type: "text"; text: string }[]; structuredContent?: unknown; isError?: boolean } | null {
  if (name === "list_known_servers") { const list = CATALOG.map((s) => ({ id: s.id, name: s.name, tools: s.tools.map((t) => ({ name: t.name, private_data: t.can.includes("P"), strangers_text: t.can.includes("U"), way_out: t.can.includes("O") })) })); return { content: [{ type: "text", text: JSON.stringify(list) }], structuredContent: { servers: list } }; }
  if (name !== "check_agent_for_leaks") return null;
  const servers = (args as { servers?: unknown } | undefined)?.servers;
  if (!Array.isArray(servers) || !servers.length || servers.length > 40 || !servers.every((s) => typeof s === "string" && s.trim() && s.length <= 80)) return { isError: true, content: [{ type: "text", text: '"servers" must be a list of 1 to 40 server names, for example ["github", "postgres", "slack"].' }] };
  const hit = find(servers.map((s: string) => s.trim())), r = report(hit.servers, hit.unknown);
  return { content: [{ type: "text", text: letter(r) }], structuredContent: r };
}

export function OPTIONS() { return new Response(null, { status: 204, headers: HEADERS }); }
export function GET() { return new Response("This is an MCP server. Send POST requests, or open /demos/does-your-agent-leak in a browser.", { status: 405, headers: { ...HEADERS, Allow: "POST, OPTIONS" } }); }
export async function POST(request: Request) {
  const text = await request.text(); if (text.length > 60_000) return fail(null, -32600, "The request is too long.", 413);
  let call: Call; try { call = JSON.parse(text); } catch { return fail(null, -32700, "The body must be JSON.", 400); }
  if (!call || typeof call !== "object" || Array.isArray(call) || call.jsonrpc !== "2.0" || typeof call.method !== "string") return fail(null, -32600, "This is not a JSON-RPC 2.0 request.", 400);
  if (call.id === undefined) return new Response(null, { status: 202, headers: HEADERS });
  const { id, method, params = {} } = call, meta = params._meta as Record<string, unknown> | undefined, asked = meta?.[VERSION], header = request.headers.get("mcp-protocol-version"), modern = asked !== undefined || method === "server/discover" || header === NEW;

  if (modern) {
    if (typeof asked !== "string") return fail(id, -32602, `params._meta["${VERSION}"] is missing.`, 400);
    if (header !== asked) return fail(id, -32020, "The MCP-Protocol-Version header and the version in _meta are different.", 400);
    if (asked !== NEW) return fail(id, -32022, "This protocol version is not supported.", 400, { supported: [NEW], requested: asked });
    const named = request.headers.get("mcp-method"); if (named !== null && named !== method) return fail(id, -32020, "The Mcp-Method header and the method in the body are different.", 400);
  }
  const done = (result: object, cache = false) => send({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, ...(cache ? { ttlMs: 3_600_000, cacheScope: "public" } : {}), _meta: { "io.modelcontextprotocol/serverInfo": INFO } } : result });
  const about = { capabilities: { tools: {} }, instructions: "Ask check_agent_for_leaks before you connect a new MCP server. Send names only, never keys." };
  if (method === "server/discover" && modern) return done({ supportedVersions: [NEW], ...about }, true);
  if (method === "initialize" && !modern) { const v = params.protocolVersion; return done({ protocolVersion: typeof v === "string" && OLD.includes(v) ? v : OLD[0], serverInfo: INFO, ...about }); }
  if (method === "ping" && !modern) return done({});
  if (method === "tools/list") return done({ tools: TOOLS }, true);
  if (method === "tools/call") { const result = run(params.name, params.arguments); return result ? done(result) : fail(id, -32602, `There is no tool with the name "${String(params.name).slice(0, 60)}".`); }
  return fail(id, -32601, "This method does not exist here.", modern ? 404 : 200);
}
