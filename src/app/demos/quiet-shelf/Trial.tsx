"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Engine } from "./lib/engine";
import { EVENINGS, METHODS, USUAL, type Method } from "./lib/store";
import styles from "./shelf.module.css";

const EACH = 100, SPINS = 5_000_000;
const ROWS: { id: Method; name: string }[] = [{ id: "store", name: "Count sales" }, { id: "minutes", name: "Count minutes" }, { id: "hours", name: "No sale for two hours" }, { id: "nobody", name: "Nobody looks" }];
type Sum = { lost: number; needless: number };
const blank = (): Sum[][] => EVENINGS.map(() => ROWS.map(() => ({ lost: 0, needless: 0 })));
const CODE = `func (w *Watch) Sold(offset uint64, item int) bool {
	if offset <= w.offset {
		return false
	}
	w.offset = offset
	s := &w.shelves[item]
	s.heard += w.clock - s.last
	s.last = w.clock
	s.sales++
	return true
}`;

export default function Trial({ engine }: { engine: Engine | null }) {
  const [sums, setSums] = useState<Sum[][]>(blank);
  const [done, setDone] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [from, setFrom] = useState(0);
  const box = useRef<HTMLDivElement>(null), frame = useRef(0), begun = useRef(false);

  const run = useCallback((e: Engine, first: number) => {
    cancelAnimationFrame(frame.current);
    const all = blank();
    let n = 0;
    setFrom(first); setSpeed(0);
    const some = () => {
      const until = performance.now() + 12;
      while (n < EACH && performance.now() < until) {
        for (let k = 0; k < all.length; k++) ROWS.forEach((r, i) => { const [lost, , needless] = e.play(first + n + 1, k, METHODS[r.id], USUAL); all[k][i].lost += lost; all[k][i].needless += needless; });
        n++;
      }
      setSums(all.map((k) => k.map((s) => ({ ...s })))); setDone(n);
      if (n < EACH) frame.current = requestAnimationFrame(some);
      else frame.current = requestAnimationFrame(() => { const t = performance.now(); e.spin(SPINS); setSpeed(SPINS / ((performance.now() - t) / 1000)); });
    };
    frame.current = requestAnimationFrame(some);
  }, []);
  useEffect(() => {
    if (!engine) return;
    const see = new IntersectionObserver(([v]) => { if (v.isIntersecting && !begun.current) { begun.current = true; run(engine, 0); } }, { threshold: 0.1 });
    see.observe(box.current!);
    return () => { see.disconnect(); cancelAnimationFrame(frame.current); };
  }, [engine, run]);

  const mean = (v: number) => (done ? v / done : 0), most = Math.max(1, ...sums.flat().map((s) => mean(s.lost)));
  return (
    <section className={styles.trial} aria-labelledby="trial">
      <div className={styles.trialHead}>
        <h2 id="trial">{EACH * EVENINGS.length} evenings, four ways</h2>
        <p>The same customers and the same bugs for every method, and one person to go and look. {done < EACH ? `${done} of ${EACH} done.` : "These are the averages for one evening."}</p>
      </div>
      <div className={styles.trialGrid} ref={box}>
        {EVENINGS.map((name, k) => (
          <div key={name} className={styles.trialCard}>
            <h3>{name}</h3>
            <table>
              <thead><tr><th scope="col">Method</th><th scope="col">Orders lost</th><th scope="col">Needless looks</th></tr></thead>
              <tbody>
                {ROWS.map((r, i) => (
                  <tr key={r.id} data-own={r.id === "store"}>
                    <th scope="row">{r.name}</th>
                    <td><span className={styles.bar}><i style={{ width: `${(100 * mean(sums[k][i].lost)) / most}%` }} /></span><b>{mean(sums[k][i].lost).toFixed(0)}</b></td>
                    <td>{r.id === "nobody" ? "" : mean(sums[k][i].needless).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <button type="button" className={styles.plain} disabled={!engine || done < EACH} onClick={() => run(engine!, from + EACH)}>Run {EACH * EVENINGS.length} new evenings</button>

      <div className={styles.engine}>
        <div>
          <h2>The engine is written in Go</h2>
          <p>One sale changes five numbers, so it fits a stream of events. A queue can deliver the same message twice, and then the second one is ignored.</p>
          <p>{speed ? `Your browser just handled ${Math.round(speed / 1e6)} million sales in one second.` : "It runs in your browser as WebAssembly."} Eight Go tests check it. One of them makes sure that when the engine says 80%, about 80% of those items are really broken.</p>
        </div>
        <pre tabIndex={0} aria-label="Go code for one sale"><code>{CODE}</code></pre>
      </div>
    </section>
  );
}
