"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import Beetle from "./Beetle";
import FundApp from "./FundApp";
import { BUGS } from "./lib/bugs.ts";
import { clock, type Bug } from "./lib/fund.ts";
import { act } from "./lib/robot.ts";
import type { Script } from "./lib/scripts.ts";
import styles from "./bug.module.css";

const MORNING = clock("2027-01-13T10:30");

/** Runs every script against every bug, on a real copy of the app that is kept off the screen. */
function runAll(scripts: Script[]): { caught: Record<string, number[]>; runs: number; ms: number } {
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;left:-9999px;top:0;width:360px";
  document.body.append(box);
  const root = createRoot(box);
  const from = performance.now();
  const caught: Record<string, number[]> = {};
  let runs = 0;
  for (const bug of [null, ...BUGS.map((b) => b.id)] as Bug[]) {
    for (const s of scripts) {
      const draw = (now: number) => flushSync(() => root.render(<FundApp key={runs} bug={bug} now={now} />));
      draw(MORNING);
      const page = { root: box, setClock: (iso: string) => draw(clock(iso)) };
      const wrong = s.steps.some((step) => { const w = act(page, step); flushSync(() => {}); return w !== null; });
      if (wrong) (caught[bug ?? "none"] ??= []).push(s.id);
      runs++;
    }
  }
  const ms = performance.now() - from;
  root.unmount();
  box.remove();
  return { caught, runs, ms };
}

export default function Matrix({ scripts }: { scripts: Script[] }) {
  const [result, setResult] = useState<(ReturnType<typeof runAll> & { scripts: Script[] }) | null>(null);
  const got = result ? BUGS.filter((b) => result.caught[b.id]).length : 0;
  return (
    <section className={styles.matrix} aria-labelledby="all">
      <div>
        <h2 id="all">{result ? `${got} of ${BUGS.length} bugs caught` : "Try every bug at once"}</h2>
        <p>{result ? `${result.runs} runs of the real screen in ${(result.ms / 1000).toFixed(1)} seconds. ${got < BUGS.length ? "Plant the last one above to see why it gets away." : "Each test catches at least one."}` : "Every test against every bug, on a hidden copy of the app."}</p>
      </div>
      <button type="button" className={styles.primary} onClick={() => setResult({ ...runAll(scripts), scripts })}>{result ? "Run it again" : "Run all of them"}</button>
      {result && (
        <div className={styles.scroll}>
          <table>
            <thead><tr><th scope="col">Bug</th>{result.scripts.map((s) => <th key={s.id} scope="col"><span className={styles.hidden}>Test </span>{s.id}</th>)}</tr></thead>
            <tbody>
              {BUGS.map((b, i) => (
                <tr key={b.id} data-free={!result.caught[b.id]}>
                  <th scope="row"><Beetle n={i} />{b.name}</th>
                  {result.scripts.map((s) => { const hit = result.caught[b.id]?.includes(s.id); return <td key={s.id}>{hit ? <i /> : null}<span className={styles.hidden}>{hit ? "caught" : "missed"}</span></td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
