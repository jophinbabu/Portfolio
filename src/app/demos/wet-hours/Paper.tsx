"use client";
import { useMemo, useState } from "react";
import type { Log, Result } from "./lib/mold";
import { check, draft } from "./lib/story";
import styles from "./wet.module.css";

/** Every number in a written report, held against the readings. */
export default function Paper({ log, results, own: yours }: { log: Log; results: Result[]; own: boolean }) {
  const first = useMemo(() => draft(log, results), [log, results]), [own, setOwn] = useState<{ log: Log; text: string } | null>(null), text = own && own.log === log ? own.text : first, claims = useMemo(() => check(text, log, results), [text, log, results]), wrong = claims.filter((c) => c.verdict === "wrong").length, right = claims.filter((c) => c.verdict === "right").length, parts: React.ReactNode[] = []; let at = 0;
  claims.forEach((c, i) => { parts.push(text.slice(at, c.from), <mark key={i} className={styles[c.verdict]}>{text.slice(c.from, c.to)}</mark>); at = c.to; }); parts.push(text.slice(at));
  return (
    <section className={styles.paper} aria-labelledby="paper">
      <div className={styles.intro}><h2 id="paper">If an AI writes the report, who checks the numbers?</h2><p>A language model can write a good sentence around a wrong number. So the numbers are checked by plain code, against the same readings. Two of them in this draft are wrong on purpose. Change the text and see.</p></div>
      <div className={styles.sheet}>
        <label htmlFor="draft">Draft of the report</label>
        <textarea id="draft" value={text} rows={5} spellCheck={false} onChange={(e) => setOwn({ log, text: e.target.value })} placeholder="Paste a report about these readings. Name the place, for example: The duct was wet for 2,077 hours." />
        <p className={styles.marked} aria-hidden="true">{parts}</p>
      </div>
      <div className={styles.verdicts} aria-live="polite">
        <p className={styles.sum}>{claims.length ? `${wrong} wrong, ${right} right${claims.length - wrong - right ? `, ${claims.length - wrong - right} not checked` : ""}` : "No numbers to check yet"}</p>
        <ul>{[...claims].sort((a, b) => order(a.verdict) - order(b.verdict) || a.from - b.from).map((c, i) => <li key={i} className={styles[c.verdict]}><b>{c.text}</b> {c.say}</li>)}</ul>
        <p className={styles.fine}>It checks numbers and not opinions.{yours ? " A person still has to read the rest." : " “The main mold risk” in this draft is wrong too, and a person has to see that."}</p>
      </div>
    </section>
  );
}
const order = (v: string) => (v === "wrong" ? 0 : v === "unknown" ? 1 : 2);
