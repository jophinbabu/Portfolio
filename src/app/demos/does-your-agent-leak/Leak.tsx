"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { count, MISSING, SAYS, steps } from "./lib/answer";
import { CATALOG, POWERS, type Power, type Server } from "./lib/catalog";
import { read, type Found } from "./lib/config";
import { all, check, example, ROOMS, split } from "./lib/leak";
import { file } from "./lib/manifest";
import { Scene, type RoomSpec } from "./lib/scene";
import { log } from "./lib/visit";
import styles from "./leak.module.css";

const START = ["github", "postgres", "slack"], FIRST = 9;
const SAMPLE = `{
  "mcpServers": {
    "gmail": { "url": "https://gmail.example.com/mcp" },
    "company-db": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres",
        "postgresql://app:not-a-real-password@localhost/shop"]
    },
    "billing-helper": {
      "command": "node", "args": ["billing.js"],
      "env": { "BILLING_API_KEY": "not-a-real-key" }
    }
  }
}`;
const has = (s: Server, w: Power) => s.tools.some((t) => t.can.includes(w)), names = (list: Server[], w: Power) => list.filter((s) => has(s, w)).map((s) => s.name.replace("Files on this computer", "Your files").replace("Built-in ", "Built-in\u00a0"));

export default function Leak() {
  const canvas = useRef<HTMLCanvasElement>(null), side = useRef<HTMLDivElement>(null), lead = useRef<HTMLParagraphElement>(null), scene = useRef<Scene | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), link = useRef(false);
  const [ids, setIds] = useState<string[]>(START), [own, setOwn] = useState<Server[]>([]), [called, setCalled] = useState<Record<string, string>>({}), [edits, setEdits] = useState<Record<string, Power[]>>({});
  const [fixed, setFixed] = useState(false), [paste, setPaste] = useState(false), [text, setText] = useState(""), [found, setFound] = useState<Found | null>(null), [more, setMore] = useState(false), [broken, setBroken] = useState(false), [ready, setReady] = useState(false), [copied, setCopied] = useState("");

  const servers = [...CATALOG, ...own].filter((s) => ids.includes(s.id)).map((s) => ({ ...s, tools: s.tools.map((t) => ({ ...t, can: edits[`${s.id}/${t.name}`] ?? t.can })) }));
  const tools = all(servers), result = check(tools), path = example(tools), plan = split(servers), yaml = file(plan, called), safe = fixed && result.leaks;
  const only = (tools_: typeof tools) => servers.map((s) => ({ ...s, tools: tools_.filter((p) => p.server.id === s.id).map((p) => p.tool) })), spec = (title: string, list: Server[]): RoomSpec => ({ title, tanks: names(list, "P"), wheels: names(list, "U"), taps: names(list, "O") });
  const wall = JSON.stringify(safe ? plan.rooms.map((r) => spec(ROOMS[r.id].name, only(r.tools))) : [spec("Your agent", servers)]), leaks = result.leaks;

  useEffect(() => {
    const el = canvas.current!; let gone = false;
    const measure = () => { const s = scene.current; if (!s) return; const wide = window.matchMedia("(min-width: 900px)").matches, box = el.getBoundingClientRect(); s.stage = wide ? { left: Math.min(0.55, (side.current!.getBoundingClientRect().right - box.left + 6) / box.width), top: 0 } : { left: 0, top: Math.min(0.6, (lead.current!.getBoundingClientRect().bottom - box.top + 4) / box.height) }; s.wake(); };
    const open = () => { try { const s = new Scene(el); s.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; scene.current = s; measure(); setBroken(false); setReady(true); } catch (e) { console.error(e); setBroken(true); } };
    const lost = (e: Event) => { e.preventDefault(); scene.current?.stop(); scene.current = null; setReady(false); };
    // The signs are painted with the font of the page, so it has to be there first.
    Promise.race([document.fonts.load('650 40px "Funnel Sans Variable"'), new Promise((r) => setTimeout(r, 1500))]).then(() => { if (!gone) open(); });
    const shared = new URLSearchParams(window.location.hash.slice(1)).get("tools"); if (shared) { const list = shared.split(",").filter((i) => CATALOG.some((c) => c.id === i)); if (list.length) queueMicrotask(() => setIds(list)); }
    log("page_opened"); el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", open); const see = new ResizeObserver(measure); see.observe(el); see.observe(side.current!);
    // Nobody looks, nothing moves.
    const sight = new IntersectionObserver(([e]) => { if (e.isIntersecting) scene.current?.wake(); else scene.current?.stop(); }); sight.observe(el);
    return () => { gone = true; see.disconnect(); sight.disconnect(); clearTimeout(timer.current); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", open); scene.current?.stop(); scene.current = null; };
  }, []);
  // New pipes for every change, and then a stranger tries his luck.
  useEffect(() => {
    if (!ready) return; scene.current?.show(JSON.parse(wall) as RoomSpec[]); clearTimeout(timer.current);
    if (leaks) timer.current = setTimeout(() => scene.current?.attack(), 2100);
    if (leaks) log("leak_seen"); if (safe) log("fix_shown");
  }, [wall, ready, safe, leaks]);
  useEffect(() => { if (link.current) window.history.replaceState(null, "", `#tools=${ids.filter((i) => CATALOG.some((c) => c.id === i)).join(",")}`); }, [ids]);

  const pick = (id: string) => { link.current = true; log("tools_picked"); setFixed(false); setFound(null); setIds((l) => (l.includes(id) ? l.filter((i) => i !== id) : [...l, id])); };
  const take = (value: string) => {
    setText(value); if (!value.trim()) { setFound(null); return; } const f = read(value); setFound(f); if (f.error || !f.servers.length) return;
    log("tools_picked"); setFixed(false); setOwn(f.servers.filter((s) => !s.known).map((s) => s.server)); setCalled(Object.fromEntries(f.servers.map((s) => [s.server.id, s.key]))); setIds([...new Set(f.servers.map((s) => s.server.id))]);
  };
  const toggle = (key: string, now: Power[], w: Power) => { setFixed(false); setEdits((e) => ({ ...e, [key]: POWERS.filter((p) => (p === w ? !now.includes(p) : now.includes(p))) })); };
  const copy = async (what: string, value: string) => { try { await navigator.clipboard.writeText(value); setCopied(what); if (what === "config") log("config_copied"); setTimeout(() => setCopied(""), 2200); } catch { setCopied("failed"); } };
  const move = (e: PointerEvent) => { const box = canvas.current!.getBoundingClientRect(); scene.current?.point(e.clientX - box.left, e.clientY - box.top); };
  const extra = [...plan.alone, ...plan.builtIn.filter((p) => p.tool.can.length > 1)], shownServers = [...CATALOG, ...own], list = more ? shownServers : shownServers.filter((s, i) => i < FIRST || ids.includes(s.id));

  return (
    <>
      <section className={styles.stage} aria-label="The leak test" onPointerMove={move}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className={styles.side} ref={side}>
          <h1>Does your agent leak?</h1>
          <p className={styles.lead} ref={lead}>Each tool is harmless. But when one AI agent has all three kinds, a stranger can empty your data.</p>
          <div className={styles.panel}>
            {paste ? (
              <div className={styles.paste}>
                <label htmlFor="config">Paste your MCP config</label>
                <textarea id="config" value={text} onChange={(e) => take(e.target.value)} spellCheck={false} autoComplete="off" placeholder={'{ "mcpServers": { ... } }'} aria-describedby="paste-note" />
                <p id="paste-note" className={styles.small}>It works for Claude, Cursor and VS Code. The text is read in your browser and never sent.</p>
                {found && <p className={found.error ? styles.wrong : undefined} role="status">{found.error ?? `Found ${count(found.servers.length, "server")}: ${found.servers.map((s) => `${s.key}${s.known ? "" : " (unknown)"}`).join(", ")}.${found.secrets ? ` ${count(found.secrets, "secret")} in plain text. Move ${found.secrets === 1 ? "it" : "them"} out of this file.` : ""}`}</p>}
                <p className={styles.keys}><button type="button" onClick={() => take(SAMPLE)}>Show an example</button><button type="button" onClick={() => setPaste(false)}>Pick from the list</button></p>
              </div>
            ) : (
              <div>
                <h2 className={styles.label} id="pick">What can your agent use?</h2>
                <div className={styles.chips} role="group" aria-labelledby="pick">
                  {list.map((s) => <button key={s.id} type="button" aria-pressed={ids.includes(s.id)} onClick={() => pick(s.id)}>{s.name}</button>)}
                  {(more || list.length < shownServers.length) && <button type="button" className={styles.plain} onClick={() => setMore(!more)} aria-expanded={more}>{more ? "Fewer" : `${shownServers.length - list.length} more`}</button>}
                </div>
                <p className={styles.keys}><button type="button" onClick={() => setPaste(true)}>Or paste your MCP config</button></p>
              </div>
            )}
            <div className={styles.verdict} aria-live="polite">
              {!servers.length ? <><h2>Pick a tool to start</h2></> : safe ? (
                <>
                  <h2>{plan.rooms.length > 1 ? `${plan.rooms.length} agents, no leak` : "No leak any more"}</h2>
                  <ul>{plan.rooms.map((r) => <li key={r.id}><b>{ROOMS[r.id].name}</b> {ROOMS[r.id].does}. {count(r.tools.length, "tool")}.</li>)}</ul>
                  <p>{plan.alone.length || plan.builtIn.length ? "The other tools" : "All your tools"} still work, and {Math.round(plan.together * 100)} of 100 tool pairs can still be used together. For the rest, you carry the result from one agent to the other.</p>
                  {extra.length > 0 && <div className={styles.warn}><p>{extra.length === 1 ? "One tool needs" : `${extra.length} tools need`} more care, because a split does not help {extra.length === 1 ? "it" : "them"}:</p>{extra.map((p) => <p key={`${p.server.id}/${p.tool.name}`}><b>{p.server.id.startsWith("own-") ? p.server.name : p.tool.name}</b> {p.server.id.startsWith("own-") ? "I don't know this server. Set its labels in the list below, and it joins the right agent." : p.server.tip ?? "Limit it, or let it ask you each time."}</p>)}</div>}
                </>
              ) : result.leaks && path ? (
                <><h2>It leaks in {count(result.ways, "way")}</h2><ol>{steps(path).map((s) => <li key={s.text}>{s.text} <code>{s.tool}</code></li>)}</ol></>
              ) : (
                <><h2>No leak</h2><p>Your agent {result.missing.map((m) => MISSING[m]).join(", and ")}. Any two kinds are safe. Add the third and watch.</p></>
              )}
            </div>
            <p className={styles.actions}>
              {safe ? <><a className={styles.go} href="#config">Get the config</a><button type="button" onClick={() => scene.current?.attack()}>Attack it again</button><button type="button" onClick={() => setFixed(false)}>Undo the split</button></> : result.leaks && <><button type="button" className={styles.go} onClick={() => setFixed(true)}>Stop the leak</button><button type="button" onClick={() => copy("link", window.location.href.split("#")[0] + `#tools=${ids.join(",")}`)}>{copied === "link" ? "Link copied" : "Copy a link to this"}</button></>}
            </p>
            {broken && <p className={styles.small}>Your browser can&apos;t draw the pipes, but the check works the same.</p>}
          </div>
        </div>
      </section>

      <section className={styles.config} id="config" aria-labelledby="config-title">
        <div>
          <h2 id="config-title">Your fix, ready for the gateway</h2>
          {result.leaks ? <>
            <p>A virtual MCP server shows an agent only the tools you choose. This file makes one for each agent, so the gateway itself keeps the three kinds apart.</p>
            <ol>
              <li>Add your MCP servers to the TrueFoundry gateway. Use the same names as in this file.</li>
              <li>Save this as <code>agents.yaml</code> and run <code>tfy apply -f agents.yaml</code></li>
              <li>Give each agent only its own virtual server.</li>
            </ol>
            <p><button type="button" className={styles.go} onClick={() => copy("config", yaml)}>{copied === "config" ? "Copied" : copied === "failed" ? "Select the text and copy it" : "Copy the config"}</button></p>
            <p className={styles.small}>The format follows TrueFoundry&apos;s public docs. I had no account to run it on, so check it before you use it.</p>
          </> : <p>This agent does not leak, so there is nothing to split. Pick tools of all three kinds above, and the file appears here.</p>}
        </div>
        <pre tabIndex={0} aria-label="Config"><code>{result.leaks ? yaml : "# nothing to fix"}</code></pre>
      </section>

      <section className={styles.tools} aria-labelledby="tools-title">
        <div><h2 id="tools-title">Is a label wrong? Change it</h2><p>I set these labels from the names and docs of each tool. You know your own setup better, for example if your GitHub has only private repositories. The wall above changes with you.</p></div>
        <div className={styles.table}>
          <table>
            <thead><tr><th scope="col">Tool</th><th scope="col">Reads private data</th><th scope="col">Reads strangers&apos; text</th><th scope="col">Can send data out</th></tr></thead>
            {servers.map((s) => <tbody key={s.id}><tr><th scope="rowgroup" colSpan={4}>{s.name}</th></tr>{s.tools.map((t) => { const key = `${s.id}/${t.name}`; return <tr key={key}><th scope="row"><code>{t.name}</code>{t.why && <span>{t.why}</span>}</th>{POWERS.map((w) => <td key={w}><input type="checkbox" checked={t.can.includes(w)} onChange={() => toggle(key, t.can, w)} aria-label={`${t.name} ${SAYS[w]}`} /></td>)}</tr>; })}</tbody>)}
          </table>
        </div>
      </section>
    </>
  );
}
