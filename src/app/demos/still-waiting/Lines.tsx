"use client";

import { useState } from "react";
import type { Message } from "./lib/hl7";
import { LINES, meaning } from "./lib/names";
import styles from "./waiting.module.css";

/** The raw message, with the broken field marked. Point at a field to read what it is. */
export default function Lines({ message, at, fixed }: { message: Message; at: string; fixed: boolean }) {
  const [on, setOn] = useState<{ segment: string; field: number; value: string } | null>(null), f = /^([A-Z0-9]{3})(?:\[(\d+)\])?-(\d+)/.exec(at), seen: Record<string, number> = {};
  const read = (e: { target: EventTarget }) => { const el = (e.target as HTMLElement).closest<HTMLElement>("[data-field]"); if (el) setOn({ segment: el.dataset.segment!, field: Number(el.dataset.field), value: el.textContent ?? "" }); };
  const now = on ?? (f ? { segment: f[1], field: Number(f[3]), value: "" } : null), text = now && meaning(now.segment, now.field);
  return (
    <div className={styles.lines}>
      <div className={styles.head}><h2>The message</h2><p role="status">{now ? <><b>{now.segment}-{now.field}</b> {text ? `is the ${text}`.replace("is the a ", "is a ").replace("is the the ", "is the ") : "is used rarely"}</> : "Point at any part to read what it is."}</p></div>
      <div className={styles.raw} onPointerOver={read} onClick={read} translate="no">
        {message.segments.map((s, i) => { const nth = (seen[s.name] = (seen[s.name] ?? 0) + 1); return (
          <p key={i}><span className={styles.kind}>{LINES[s.name] ?? s.name}</span><code><b>{s.name}</b>{s.fields.slice(s.name === "MSH" ? 2 : 1).map((v, k) => { const n = k + (s.name === "MSH" ? 2 : 1), bad = f && f[1] === s.name && Number(f[2] ?? 1) === nth && Number(f[3]) === n; return <span key={n}>|{v && <span data-field={n} data-segment={s.name} data-mark={bad ? (fixed ? "good" : "bad") : undefined}>{v}</span>}</span>; })}</code></p>
        ); })}
      </div>
    </div>
  );
}
