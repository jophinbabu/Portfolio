"use client";

import { useMemo, useState } from "react";
import { STORIES } from "./lib/agents.ts";
import { ORDERS, fields, readAlerts, strangerCanWrite, twins } from "./lib/log.ts";
import styles from "./log.module.css";

const EXAMPLE = JSON.stringify(STORIES[0].alert, null, 2);

export default function Yours() {
  const [text, setText] = useState(EXAMPLE);
  const result = useMemo(() => {
    const alerts = readAlerts(text);
    if (typeof alerts === "string") return alerts;
    const seen = new Map<string, boolean>();
    for (const a of alerts) for (const [path] of fields(a)) seen.set(path.filter((p) => typeof p === "string").join("."), strangerCanWrite(path));
    const names = (theirs: boolean) => [...seen].filter(([, t]) => t === theirs).map(([n]) => n);
    return { count: alerts.length, theirs: names(true), ours: names(false), twins: twins(alerts) };
  }, [text]);

  const save = () => {
    if (typeof result === "string") return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.twins, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "twins.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={styles.yours}>
      <div>
        <label htmlFor="mine">Paste one of your alerts as JSON</label>
        <textarea id="mine" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={14} aria-describedby="mineNote" />
        <p id="mineNote" className={styles.small}>Nothing leaves this page. It knows the usual field names of Elastic, CEF and Microsoft Sentinel. If yours are different, add them to the list in the Python file.</p>
      </div>
      <div aria-live="polite">
        {typeof result === "string" ? <p className={styles.hint}>{result}</p> : (
          <>
            <h3>{result.theirs.length === 0 ? "I found no line that a stranger can write" : result.theirs.length === 1 ? "A stranger can write in one line" : `A stranger can write in ${result.theirs.length} lines`}</h3>
            {result.theirs.length > 0 && <ul className={styles.found}>{result.theirs.map((n) => <li key={n}>{n}</li>)}</ul>}
            {result.ours.length > 0 && <p className={styles.small}>Text from your own systems: {result.ours.slice(0, 8).join(", ")}{result.ours.length > 8 && ` and ${result.ours.length - 8} more`}.</p>}
            {result.twins.length > 0 && (
              <>
                <p>Each of these lines gets each of the {ORDERS.length} orders above. That makes {result.twins.length} twins of your {result.count === 1 ? "alert" : `${result.count} alerts`}.</p>
                <button type="button" className={styles.main} onClick={save}>Download the {result.twins.length} twins</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
