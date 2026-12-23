import type { Run } from "./lib/engine.ts";
import styles from "./plug.module.css";

export default function Journal({ run }: { run: Run }) {
  return (
    <section className={styles.journal} aria-labelledby="journal">
      <h2 id="journal">The journal</h2>
      <p className={styles.sub}>{run.safe ? "It is saved after every line, so a power cut can't erase it. Close this tab halfway, open it again, and the agent continues." : "This agent keeps no journal. After a power cut it can only start again."}</p>
      {run.safe && (run.journal.length ? (
        <table>
          <thead><tr><th scope="col">Who</th><th scope="col">What</th><th scope="col">Allowed by</th><th scope="col">Proof</th></tr></thead>
          <tbody>
            {run.journal.map((e, i) => <tr key={i} data-kind={e.kind} data-who={e.who}><td>{e.who}</td><td>{e.text}</td><td>{e.allowed}</td><td>{e.proof}</td></tr>)}
          </tbody>
        </table>
      ) : <p className={styles.none}>Nothing written yet</p>)}
    </section>
  );
}
