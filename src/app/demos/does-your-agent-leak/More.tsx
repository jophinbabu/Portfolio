"use client";

import { useState, useSyncExternalStore } from "react";
import { before, log, now, STEPS, watch, type Step } from "./lib/visit";
import styles from "./leak.module.css";

/** Calls the real MCP server the way an agent would. */
export function Ask({ open = false }: { open?: boolean }) {
  const path = `/${open ? "play" : "demos"}/does-your-agent-leak/mcp`;
  const [names, setNames] = useState("github, postgres, slack"), [reply, setReply] = useState<{ text: string; time: number } | null>(null), [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true); const from = performance.now(), version = "2026-07-28";
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": version, "Mcp-Method": "tools/call", "Mcp-Name": "check_agent_for_leaks" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_agent_for_leaks", arguments: { servers: names.split(",").map((n) => n.trim()).filter(Boolean) }, _meta: { "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientInfo": { name: "demo-page", version: "1.0.0" }, "io.modelcontextprotocol/clientCapabilities": {} } } }) });
      const j = await r.json(); setReply({ text: j.result?.content?.[0]?.text ?? j.error?.message ?? "No answer", time: Math.round(performance.now() - from) }); log("mcp_tried");
    } catch { setReply({ text: "No answer. Check your connection and ask again.", time: 0 }); }
    setBusy(false);
  };
  return (
    <section className={styles.ask} aria-labelledby="ask-title">
      <div>
        <h2 id="ask-title">Your agent can ask too</h2>
        <p>The same check runs as an MCP server. Add it to Claude Code, and it can test a new tool before you connect it.</p>
        <pre tabIndex={0} aria-label="Command for Claude Code"><code>{`claude mcp add --transport http leak-check \\\n  https://jophinbabu.in${path}`}</code></pre>
        <p>{!open && <>AI assistants can read about it in <a href="/demos/does-your-agent-leak/llms.txt">llms.txt</a>. </>}It speaks the newest version of the protocol, from July 2026, and the older ones.</p>
      </div>
      <div className={styles.console}>
        <form onSubmit={(e) => { e.preventDefault(); ask(); }}><label htmlFor="ask">Ask about these servers</label><div><input id="ask" value={names} onChange={(e) => setNames(e.target.value)} autoComplete="off" /><button type="submit" className={styles.go} disabled={busy}>{busy ? "Asking" : "Ask"}</button></div></form>
        <p aria-live="polite">{reply ? (reply.time ? `Answer after ${reply.time} ms` : "No answer") : "The answer of the server shows here"}</p>
        <pre tabIndex={0} aria-label="Answer"><code>{reply?.text ?? " "}</code></pre>
      </div>
    </section>
  );
}

const SAY: Record<Step, [string, string]> = { page_opened: ["Opened the page", "Do people come?"], tools_picked: ["Picked or pasted their own tools", "Do they trust it with their setup?"], leak_seen: ["Saw a leak", "Is the problem real for them?"], fix_shown: ["Pressed Stop the leak", "Do they want the fix?"], config_copied: ["Copied the config", "Will they try the gateway?"], mcp_tried: ["Asked the MCP server", "Would their agent use it?"] };
const SQL = `-- Share of visitors who reach each step, by week and source
with steps as (
  select visitor_id, source, date_trunc('week', min(at)) as week,
    bool_or(event = 'tools_picked')  as picked,
    bool_or(event = 'fix_shown')     as fixed,
    bool_or(event = 'config_copied') as copied,
    bool_or(event = 'signed_up')     as signed_up
  from events
  group by visitor_id, source
)
select week, source, count(*) as visitors,
  round(100.0 * avg(picked::int), 1)    as pct_picked,
  round(100.0 * avg(fixed::int), 1)     as pct_fixed,
  round(100.0 * avg(copied::int), 1)    as pct_copied,
  round(100.0 * avg(signed_up::int), 1) as pct_signed_up
from steps
group by week, source
order by week, visitors desc;`;
/** The funnel, shown with the visitor's own steps. */
export function Growth() {
  const seen = useSyncExternalStore(watch, now, before);
  return (
    <section className={styles.growth} aria-labelledby="growth-title">
      <div>
        <h2 id="growth-title">How this would bring developers to TrueFoundry</h2>
        <p>Free scanners for this problem exist, and they stop at a warning. This page goes one step further: the fix is a file for your gateway. So the shortest way to stop the leak is to try the product.</p>
        <h3>What I would test first</h3>
        <ul>
          <li>Start with the paste box or with the list. Which one gets more people to their own result?</li>
          <li>Send the config straight into a new TrueFoundry workspace, so nobody has to copy it.</li>
          <li>Publish one page for each pair, such as &ldquo;GitHub and Slack in one agent&rdquo;, for search engines and AI assistants.</li>
        </ul>
      </div>
      <div>
        <h3>Your own visit, as a funnel</h3>
        <ol className={styles.funnel}>{STEPS.map((s) => <li key={s} data-done={seen[s] !== undefined}><b>{SAY[s][0]}</b><span>{SAY[s][1]}</span><em>{seen[s] === undefined ? "not yet" : seen[s]! < 1000 ? "at the start" : `after ${Math.round(seen[s]! / 1000)} s`}</em></li>)}</ol>
        <p className={styles.small}>This list lives in this tab only. Nothing is stored or sent.</p>
        <details><summary>The query for the real numbers</summary><pre tabIndex={0} aria-label="SQL query"><code>{SQL}</code></pre></details>
      </div>
    </section>
  );
}
