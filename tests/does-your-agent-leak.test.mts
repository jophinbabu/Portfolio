import assert from "node:assert/strict";
import { test } from "node:test";
import { find, letter, report } from "../src/app/demos/does-your-agent-leak/lib/answer.ts";
import { CATALOG, POWERS, serverById, type Server } from "../src/app/demos/does-your-agent-leak/lib/catalog.ts";
import { name, read } from "../src/app/demos/does-your-agent-leak/lib/config.ts";
import { all, check, example, ROOMS, split } from "../src/app/demos/does-your-agent-leak/lib/leak.ts";
import { file, manifest } from "../src/app/demos/does-your-agent-leak/lib/manifest.ts";

const pick = (...ids: string[]) => ids.map((i) => serverById(i)!), every = <T,>(list: T[]): T[][] => list.reduce<T[][]>((a, x) => a.concat(a.map((s) => [...s, x])), [[]]);

test("tool names are unique inside a server, and server names in the list", () => {
  assert.equal(new Set(CATALOG.map((s) => s.id)).size, CATALOG.length);
  for (const s of CATALOG) { assert.equal(new Set(s.tools.map((t) => t.name)).size, s.tools.length); assert.ok(s.tools.some((t) => t.can.length), s.id); for (const t of s.tools) assert.ok(!(t.changes && t.can.length), t.name); }
});
test("three kinds leak, any two do not", () => {
  assert.equal(check(all(pick("github", "postgres", "slack"))).ways, 12 * 7 * 6); assert.ok(check(all(pick("github"))).leaks); assert.deepEqual(check(all(pick("notion", "slack"))).missing, ["U"]); assert.deepEqual(check(all(pick("filesystem"))).missing, ["U", "O"]); assert.deepEqual(check(all(pick("fetch"))).missing, ["P"]); assert.deepEqual(check([]).missing, POWERS);
});
test("the example attack uses three servers if it can, and starts where a stranger can write", () => {
  const e = example(all(pick("github", "postgres", "slack")))!; assert.deepEqual([e.stranger.tool.name, e.loot.tool.name, e.exit.tool.name], ["issue_read", "query", "slack_send_message"]); assert.equal(example(all(pick("notion"))), null);
});
test("for each of the 65,536 sets of servers: no agent leaks and no tool is lost", () => {
  for (const set of every(CATALOG)) {
    const p = split(set), placed = new Set(p.rooms.flatMap((r) => r.tools).map((t) => `${t.server.id}/${t.tool.name}`));
    for (const r of p.rooms) { assert.ok(!check(r.tools).leaks); for (const t of r.tools) assert.ok(!t.tool.can.includes(ROOMS[r.id].lacks) && !t.server.builtIn); }
    assert.equal(placed.size + p.alone.length + p.builtIn.length, all(set).length); assert.ok(p.together >= 0 && p.together <= 1);
  }
});
test("tools that change things stay away from strangers' text when there is a Sender", () => {
  const p = split(pick("github", "postgres", "slack")); assert.deepEqual(p.rooms.map((r) => r.id), ["reader", "sender"]); assert.ok(!p.rooms[0].tools.some((t) => t.tool.changes)); assert.ok(p.rooms[1].tools.some((t) => t.tool.name === "merge_pull_request"));
});
test("a Browser appears only for tools that read the web and send in one step", () => {
  assert.deepEqual(split(pick("gmail", "postgres")).rooms.map((r) => r.id), ["reader", "sender"]); assert.ok(split(pick("fetch", "filesystem")).rooms.some((r) => r.id === "browser"));
});
test("a tool with all three powers is named, not hidden", () => { const r = report(pick("supabase", "slack")); assert.deepEqual(r.can_do_all_three_alone, ["Supabase: execute_sql"]); assert.match(letter(r), /a split does not help/); assert.ok(!r.truefoundry_yaml.includes("execute_sql")); });
test("the config follows the rules of the TrueFoundry docs", () => {
  for (const set of [pick("github", "postgres", "slack"), CATALOG, pick("fetch", "filesystem")]) for (const room of split(set).rooms) {
    const m = manifest(room, "safe", { github: "My GitHub!!" }); assert.match(m.name, /^[a-z][a-z0-9-]{1,71}[a-z0-9]$/); assert.equal(m.type, "mcp-server/virtual"); assert.ok(m.description.length >= 1 && m.description.length <= 1000); assert.ok(m.servers.length);
    assert.equal(new Set(m.servers.map((s) => s.tool_slug)).size, m.servers.length); for (const s of m.servers) { assert.match(s.name, /^[a-z][a-z0-9-]{1,71}[a-z0-9]$/); assert.match(s.tool_slug, /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/); assert.ok(s.tool_slug.length <= 16); assert.ok(s.enabled_tools.length); for (const t of s.enabled_tools) assert.ok(`${t}_${s.tool_slug}`.length <= 64, t); }
  }
  const y = file(split(pick("github", "postgres", "slack")), { github: "My GitHub!!" }); assert.equal(y.split("\n---\n").length, 2); assert.match(y, /- name: my-github\n {4}tool_slug: github\n {4}enabled_tools:\n {6}- get_file_contents/); assert.ok(!/undefined|\[object/.test(y));
});
test("configs of Claude, VS Code and others are read, and secrets are only counted", () => {
  const claude = read(`{"mcpServers":{"gh":{"command":"npx","args":["-y","@modelcontextprotocol/server-github"],"env":{"GITHUB_PERSONAL_ACCESS_TOKEN":"ghp_secret1"}},"db":{"command":"npx","args":["-y","@modelcontextprotocol/server-postgres","postgresql://u:secret2@localhost/db"]},"My CRM":{"url":"https://crm.example.com/mcp?key=x","headers":{"Authorization":"Bearer \${CRM}"}},}}`);
  assert.deepEqual(claude.servers.map((s) => [s.key, s.server.id, s.known]), [["gh", "github", true], ["db", "postgres", true], ["My CRM", "own-my-crm", false]]); assert.equal(claude.secrets, 2); assert.ok(!/secret1|secret2/.test(JSON.stringify(claude)));
  assert.equal(read(`{\n// my servers\n"servers":{"notion":{"type":"http","url":"https://mcp.notion.com/mcp"}}}`).servers[0].server.id, "notion"); assert.equal(read(`{"mcp":{"servers":{"x":{"command":"uvx","args":["mcp-server-fetch"]}}}}`).servers[0].server.id, "fetch");
  assert.equal(read(`{"mcpServers":{"a":{"command":"x","env":{"API_KEY":"\${input:key}","OTHER_TOKEN":"tfy-secret://a/b"}}}}`).secrets, 0); assert.equal(read(`{"mcpServers":{"a":{"command":"x","args":["--api-key","abc123","--token=zzz"]}}}`).secrets, 2);
});
test("broken input gets a helpful answer and never throws", () => { for (const t of ["", "{", "[]", "null", "12", '"a"', "{}", '{"mcpServers":[]}', '{"mcpServers":null}']) assert.ok(read(t).error, t); assert.deepEqual(read('{"mcpServers":{"a":null,"b":5}}').servers.map((s) => s.known), [false, false]); });
test("names become names that TrueFoundry accepts", () => { for (const n of ["My CRM", "a", "", "9lives", "ÄÖÜ", "--x--", "a".repeat(200), "Files on this computer"]) assert.match(name(n), /^[a-z][a-z0-9-]{1,71}[a-z0-9]$/, n); });
test("an agent can name servers the way it likes", () => { const f = find(["GitHub", "github", "Google Drive", "mcp-server-postgres", "Zendesk"]); assert.deepEqual(f.servers.map((s: Server) => s.id), ["github", "google-drive", "postgres", "own-zendesk"]); assert.deepEqual(f.unknown, ["Zendesk"]); assert.match(letter(report(f.servers, f.unknown)), /I don't know these servers[^\n]*Zendesk/); });
