"use client";

import { useMemo, useState } from "react";
import { lineKey, matchAll, readStatement, type Match, type Part } from "./lib/bank.ts";
import { aed, short, type Placement, type Terms } from "./lib/fee.ts";
import { STATEMENT } from "./lib/sample.ts";
import styles from "./clock.module.css";

const WORDS: Record<Match["verdict"], string> = { clear: "Match", check: "Please check", seen: "Recorded", out: "Skipped", none: "No match" };

export default function Bank({ placements, terms, news, onRecord }: { placements: Placement[]; terms: Terms; news: string; onRecord: (parts: Part[]) => void }) {
  const [text, setText] = useState(STATEMENT);
  const [refused, setRefused] = useState<string[]>([]);
  const { lines, unread } = useMemo(() => readStatement(text), [text]);
  const matches = useMemo(() => matchAll(lines, placements, terms), [lines, placements, terms]);
  const clear = matches.filter((m) => m.verdict === "clear");

  return (
    <section className={styles.sheet} aria-labelledby="bank">
      <h2 id="bank">Match the bank statement</h2>
      <label htmlFor="statement">Paste it here, one payment per line. It stays in your browser.</label>
      <textarea id="statement" rows={5} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      <ul className={styles.matches}>
        {matches.map((m, i) => {
          const key = lineKey(m.line);
          const no = refused.includes(key);
          return (
            <li key={`${key}${i}`} data-verdict={m.verdict}>
              <div><b>{m.line.text}</b><b>{m.line.amount < 0 ? `-${aed(-m.line.amount)}` : aed(m.line.amount)}</b></div>
              <p><span>{no && m.verdict === "check" ? "Left open" : WORDS[m.verdict]}</span> {short(m.line.day)}. {m.reason}</p>
              {m.verdict === "check" && !no && (
                <p>
                  <button type="button" className={styles.secondary} onClick={() => onRecord(m.parts)}>Yes, record it</button>
                  <button type="button" className={styles.plain} onClick={() => setRefused([...refused, key])}>Leave it open</button>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {unread.length > 0 && <p className={styles.unread}>Could not read {unread.length === 1 ? "this line" : "these lines"}: {unread.join(" / ")}. Use day/month/year, text, amount.</p>}
      {clear.length > 0 && <button type="button" className={styles.primary} onClick={() => onRecord(clear.flatMap((m) => m.parts))}>{clear.length === 1 ? "Record the clear match" : `Record ${clear.length} clear matches`}</button>}
      <p className={styles.news} role="status">{news}</p>
    </section>
  );
}
