import { CATALOG, type Server } from "./catalog.ts";

export type Found = { servers: { key: string; server: Server; known: boolean }[]; /** Secrets written in plain text. Only their number is kept, never the text. */ secrets: number; error?: string };
const SECRET = /(key|token|secret|password|authorization|bearer|credential)/i;
/** `${input:key}` and `$KEY` point to a secret, they are not one. */
const pointer = (v: string) => /^\s*(bearer\s+)?(\$\{?[\w:.-]+\}?|<[^>]*>|tfy-secret:\/\/\S+)?\s*$/i.test(v);

/** Reads the MCP config of Claude, Cursor, VS Code and others. It looks at names and addresses, and forgets everything else. */
export function read(text: string): Found {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1")); } catch { return { servers: [], secrets: 0, error: "This is not valid JSON. Copy the whole file, from the first { to the last }." }; }
  const root = data as Record<string, unknown> | null, list = root && typeof root === "object" && !Array.isArray(root) ? (root.mcpServers ?? root.servers ?? (root.mcp as Record<string, unknown> | undefined)?.servers) : undefined;
  if (!list || typeof list !== "object" || Array.isArray(list)) return { servers: [], secrets: 0, error: 'I found no "mcpServers" in this file. In VS Code the name is "servers".' };
  let secrets = 0; const servers: Found["servers"] = [];
  for (const [key, raw] of Object.entries(list as Record<string, unknown>).slice(0, 40)) {
    const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, args = Array.isArray(s.args) ? s.args.filter((a): a is string => typeof a === "string") : [];
    for (const box of [s.env, s.headers]) if (box && typeof box === "object") for (const [k, v] of Object.entries(box)) if (typeof v === "string" && SECRET.test(k) && !pointer(v)) secrets++;
    args.forEach((a, i) => { if ((/^--?[\w-]*(key|token|secret|password)[\w-]*=.+/i.test(a) && !pointer(a.split("=").slice(1).join("="))) || (i && /^--?[\w-]*(key|token|secret|password)[\w-]*$/i.test(args[i - 1]) && !pointer(a)) || /^\w+:\/\/[^/\s:]+:[^@\s$]+@/.test(a)) secrets++; });
    // The package or address says more than the nickname, so it is asked first.
    const hints = [...args.filter((a) => !/^-/.test(a) && !/:\/\/[^/]*@/.test(a)), typeof s.url === "string" ? s.url.split("?")[0] : "", typeof s.command === "string" ? s.command : "", key].map((h) => h.toLowerCase().split(/[^a-z0-9]+/));
    const joined = (w: string, words: string[]) => w.split("-").every((part) => words.includes(part)), hit = hints.map((words) => CATALOG.find((c) => c.find.some((w) => joined(w, words)))).find(Boolean);
    servers.push(hit ? { key, server: hit, known: true } : { key, known: false, server: { id: `own-${name(key)}`, name: key.slice(0, 40), find: [], tools: [{ name: "all tools", can: ["P", "U", "O"], why: "I don't know this server, so I expect the worst. Change it in the list below" }] } });
  }
  return { servers, secrets };
}
/** A name that TrueFoundry accepts: lowercase letters, digits and hyphens, 3 to 73 characters, starting with a letter. */
export function name(text: string): string { const n = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+/, "").slice(0, 73).replace(/-+$/, ""); return n.length < 3 ? `${n || "my"}-mcp` : n; }
