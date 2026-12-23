"use client";

import { useMemo, useState } from "react";
import { everyMoment, type Moment } from "./lib/engine.ts";
import styles from "./plug.module.css";

export default function EveryMoment({ onReplay }: { onReplay: (safe: boolean, after: number) => void }) {
  const rows = useMemo(() => [{ safe: true, name: "With a journal", moments: everyMoment(true) }, { safe: false, name: "Without one", moments: everyMoment(false) }], []);
  const [look, setLook] = useState<{ safe: boolean; m: Moment } | null>(null);
  const good = (m: Moment) => m.orders === 1 && m.emails === 1;
  const end = (m: Moment) => `${m.orders === 1 ? "one order" : `${m.orders} orders`} and ${m.emails === 1 ? "one email" : `${m.emails} emails`}`;

  return (
    <section className={styles.every} aria-labelledby="every">
      <h2 id="every">Every moment, tried</h2>
      <p className={styles.sub}>Your browser just ran the purchase once for each dot and cut the power there. Pick a dot to replay it.</p>
      {rows.map((r) => (
        <div key={r.name} className={styles.row}>
          <h3>{r.name}</h3>
          <div className={styles.dots}>
            {r.moments.map((m) => (
              <button key={m.after} type="button" data-good={good(m)} aria-label={`${r.name}, power cut after it ${m.did}: ${end(m)}`} onClick={() => onReplay(r.safe, m.after)} onMouseEnter={() => setLook({ safe: r.safe, m })} onFocus={() => setLook({ safe: r.safe, m })}>{good(m) ? "" : m.orders > 1 ? "2" : ""}</button>
            ))}
          </div>
          <p>{r.moments.filter(good).length} of {r.moments.length} end with one order and one email</p>
        </div>
      ))}
      <p className={styles.look}>{look ? <>Power cut right after it {look.m.did}: {end(look.m)}.</> : "A dot marked 2 bought the part twice."}</p>
    </section>
  );
}
