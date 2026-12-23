import { compare, money, quotesSeen, readJournal, REQUEST, STEPS, stepOf, type Run } from "./lib/engine.ts";
import styles from "./plug.module.css";

interface Props {
  run: Run; started: boolean; said: string; waiting: boolean; over: boolean;
  onStart: () => void; onAgain: () => void; onDecide: (quote: string) => void; onMode: (safe: boolean) => void;
}

/** The agent's own screen. It goes black without power, because everything on it lives in memory. */
export default function Agent({ run, started, said, waiting, over, onStart, onAgain, onDecide, onMode }: Props) {
  const on = run.memory !== null;
  const now = stepOf(run);
  const at = now ? STEPS.findIndex((s) => s.id === now) : STEPS.length;
  const done = run.safe ? readJournal(run.journal).done : new Set(STEPS.slice(0, at).map((s) => s.id));
  const options = waiting ? compare(quotesSeen(run)!, REQUEST.budget) : null;

  return (
    <section className={styles.screen} data-on={on} aria-labelledby="agent">
      {on ? (
        <>
          <div className={styles.screenHead}>
            <h2 id="agent">The agent</h2>
            <div className={styles.mode} role="group" aria-label="How the agent restarts">
              <button type="button" aria-pressed={run.safe} onClick={() => onMode(true)}>With a journal</button>
              <button type="button" aria-pressed={!run.safe} onClick={() => onMode(false)}>Without one</button>
            </div>
          </div>
          <div className={styles.work}>
            <ol className={styles.steps}>
              {STEPS.map((s) => {
                const state = done.has(s.id) ? "done" : s.id === now && started ? "now" : "next";
                return <li key={s.id} data-state={state}><i aria-hidden />{s.name}<span className={styles.hidden}>{state === "done" ? ", done" : state === "now" ? ", now" : ""}</span></li>;
              })}
            </ol>
            <div>
              <p className={styles.said} role="status">{said}</p>
              {options && (
                <div className={styles.decide}>
                  <h3>Your decision as the buyer</h3>
                  <p>The budget is {money(REQUEST.budget)}. {options.left.map((q) => q.supplier).join(", ")} is left out, because its quote has no warranty.</p>
                  {options.usable.map((q) => (
                    <button key={q.id} type="button" className={styles.option} onClick={() => onDecide(q.id)}>
                      <b>{q.supplier}</b><b>{money(q.price)}</b>
                      <span>{q.over ? `${money(q.over)} over budget` : "Within budget"}</span><span>{q.days} days</span>
                    </button>
                  ))}
                </div>
              )}
              {!started && <button type="button" className={styles.primary} onClick={onStart}>Start the purchase</button>}
              {over && <button type="button" className={styles.primary} onClick={onAgain}>Run it again</button>}
            </div>
          </div>
        </>
      ) : (
        <div className={styles.dark}>
          <h2 id="agent">No power</h2>
          <p role="status">{said}</p>
          <p>Everything the agent held in its memory is gone.</p>
        </div>
      )}
    </section>
  );
}
