"use client";
import { useEffect, useRef, useState } from "react";
import { emptyReport, runEvenings } from "./lib/evening.ts";
import type { Report } from "./lib/evening.ts";
import styles from "./stand.module.css";

export default function Trial({ first, count }: { first: Report; count: number }) {
  const [r, setR] = useState(first), [busy, setBusy] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  const play = async () => {
    const mine = ++run.current, now = emptyReport(), from = 100000 + Math.floor(Math.random() * 1e8);
    setBusy(true);
    while (now.evenings < count) {
      runEvenings(now, from + now.evenings, 2);
      if (now.evenings % 10 === 0) setR({ ...now });
      await new Promise((k) => setTimeout(k, 0));
      if (mine !== run.current) return;
    }
    setBusy(false);
  };
  const rows = [["Do nothing", r.nothing], ["Send each stuck plane to the first free stand", r.first], ["This planner", r.ours]] as const;
  return (
    <section className={styles.trial} aria-labelledby="trial">
      <header>
        <h2 id="trial">{Math.round((1 - r.ours / r.first) * 100)}% less time lost than taking the first free stand</h2>
        <p>One good example proves nothing. So your browser can play {count} other invented evenings, each with one to three late planes, and handle every one in three ways.</p>
        <button type="button" className={styles.main} disabled={busy} onClick={play}>{busy ? `Evening ${r.evenings} of ${count}` : `Play ${count} new evenings`}</button>
      </header>
      <div>
        <h3>Time lost by all passengers together, on an average evening</h3>
        <dl>
          {rows.map(([name, n], i) => <div key={name} data-best={i === 2}><dt>{name}</dt><dd><i style={{ width: `calc((100% - 8rem) * ${(n / r.nothing).toFixed(4)})` }} /><b>{Math.round(n / r.evenings / 60)} hours</b></dd></div>)}
        </dl>
      </div>
      <p className={styles.score}>Against the first free stand, the planner was better on <b>{r.better}</b> evenings, equal on <b>{r.same}</b> and worse on <b>{r.worse}</b>. There were <b>{r.clash}</b> evenings with a clash, and on <b>{r.solved}</b> of them it left no plane waiting. On the others some waiting stayed. A full airport cannot always be fixed.</p>
    </section>
  );
}
