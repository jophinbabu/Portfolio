"use client";

import { useEffect, useRef, useState } from "react";
import type { Answer } from "./lib/tally.worker";
import type { Mode, Tally } from "./lib/gateway";
import { number, RULES } from "./lib/words";
import styles from "./shadow.module.css";

const CROWDS = [5, 10, 20, 50];
type Reply = { status: number; time: number; body: string };

/** The three rules for everybody, counted in a worker each time the crowd size changes. */
export function Everyone({ first }: { first: Record<Mode, Tally> }) {
  const [least, setLeast] = useState(20), [rows, setRows] = useState<Partial<Record<Mode, Tally>>>(first), worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const count = (n: number) => {
    setLeast(n); setRows({}); worker.current?.terminate();
    const w = new Worker(new URL("./lib/tally.worker.ts", import.meta.url)); worker.current = w;
    w.onmessage = (e: MessageEvent<Answer>) => setRows((r) => ({ ...r, [e.data.mode]: e.data.tally })); w.postMessage(n);
  };
  return (
    <section className={styles.proof} aria-labelledby="everyone">
      <div>
        <h2 id="everyone">It is not only her</h2>
        <p>I ran the same three rules for all 10,000 patients. Each one gets the same three requests, and then the answers are put together.</p>
        <fieldset className={styles.least}><legend>Smallest crowd</legend>{CROWDS.map((c) => <label key={c}><input type="radio" name="least-all" checked={least === c} onChange={() => count(c)} /><span>{c}</span></label>)}</fieldset>
      </div>
      <table>
        <caption className={styles.hide}>What each rule does for 10,000 invented patients</caption>
        <thead><tr><th scope="col">Rule</th><th scope="col">Patients who stand alone</th><th scope="col">Detail the agents still get</th></tr></thead>
        <tbody>
          {RULES.map((r) => { const t = rows[r.id]; return (
            <tr key={r.id}>
              <th scope="row">{r.short}</th>
              <td data-head="Patients who stand alone"><strong>{t ? number(Math.round(t.found * 10_000)) : "Counting"}</strong><i data-kind="alone" style={{ inlineSize: `${(t?.found ?? 0) * 100}%` }} /></td>
              <td data-head="Detail the agents still get"><strong>{t ? `${Math.round(t.kept * 100)}%` : "Counting"}</strong><i data-kind="kept" style={{ inlineSize: `${(t?.kept ?? 0) * 100}%` }} /></td>
            </tr>
          ); })}
        </tbody>
      </table>
    </section>
  );
}

const ASKS = [{ patient: 296, agent: "exercise", crowd: 20 }, { patient: 296, agent: "ride", crowd: 20 }, { patient: 296, agent: "food", crowd: 20 }];
/** Calls the real endpoint. What was said before goes back in with each request, so the budget works without a database. */
export function Api({ path = "/demos/the-shadow-stays/api" }: { path?: string }) {
  const [replies, setReplies] = useState<Reply[]>([]), [busy, setBusy] = useState(false), turn = replies.length;
  const said = turn ? (() => { try { return JSON.parse(replies[turn - 1].body).said as Record<string, number> | undefined; } catch { return undefined; } })() : undefined;
  const body = JSON.stringify({ ...ASKS[Math.min(turn, 2)], ...(said ? { said } : {}) });
  const send = async () => {
    setBusy(true); const from = performance.now();
    try { const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body }), text = await r.text(); setReplies((a) => [...a, { status: r.status, time: Math.round(performance.now() - from), body: text }]); }
    catch { setReplies((a) => [...a, { status: 0, time: 0, body: "No answer. Check your connection and start again." }]); }
    setBusy(false);
  };
  const last = replies[turn - 1], failed = last && last.status !== 200, over = turn >= 3 || failed;
  const pretty = (text: string) => { try { return JSON.stringify(JSON.parse(text), null, 2).replace(/\{\n\s+"sex": \d[^}]*\}/g, (m) => m.replace(/\s*\n\s*/g, " ")); } catch { return text; } };
  return (
    <section className={styles.api} aria-labelledby="api">
      <div>
        <h2 id="api">The gateway is also a REST API</h2>
        <p>Here the hospital does not know the next question yet. Each request is measured together with everything that was said before, so later agents get less.</p>
        <button type="button" className={styles.go} disabled={busy} onClick={over ? () => setReplies([]) : send}>{busy ? "Sending" : over ? "Start again" : ["Send the exercise request", "Send the ride request", "Send the food request"][turn]}</button>
      </div>
      <div className={styles.code}>
        <p>{over ? "The last request" : "The next request"}</p>
        <pre tabIndex={0} aria-label="Request"><code>{`POST ${path}\n${over ? JSON.stringify(ASKS[Math.min(turn, 3) - 1]) : body}`}</code></pre>
        <p aria-live="polite">{last ? (last.status ? `Answer ${turn} came back with status ${last.status} in ${last.time} ms` : "No answer") : "The answer will show here"}</p>
        <pre tabIndex={0} aria-label="Answer" data-empty={!last}><code>{last ? pretty(last.body) : "\n\n\n"}</code></pre>
      </div>
    </section>
  );
}
