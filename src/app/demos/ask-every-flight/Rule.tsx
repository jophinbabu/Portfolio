"use client";
import { useMemo, useState } from "react";
import { RULE, cleanRun, failsWithin, lines, straightFails } from "./lib/gate.ts";
import { average, readTable, verdict } from "./lib/table.ts";
import styles from "./gate.module.css";

const BROKEN = [10, 20, 30, 40, 50, 60, 70, 80, 90], NORMAL = [0.1, 0.2, 0.5, 1, 2, 3, 5];
const SAMPLE = `flight,worked,failed
A11,64,0
A12,71,0
A13,58,1
A14,0,4
A15,66,0
A16,3,0
A17,69,0
A18,74,0
A19,61,0
A20,0,0
A21,70,0`;
const SAY = { stop: "Stop", wait: "Wait", clear: "Clear" };

function Seats({ row }: { row: string }) {
  return <span className={styles.seats} aria-hidden="true">{[...row].map((c, i) => <i key={i} data-is={c === "x" ? "bad" : c === "o" ? "good" : "open"} />)}</span>;
}

export default function Rule() {
  const [broken, setBroken] = useState(4), [normal, setNormal] = useState(3), [text, setText] = useState(SAMPLE);
  const base = useMemo(() => ({ normal: NORMAL[normal] / 100, broken: BROKEN[broken] / 100, alarm: RULE.alarm, miss: RULE.miss }), [broken, normal]);
  const read = useMemo(() => readTable(text, base), [text, base]);
  const groups = read.rows?.length ?? RULE.groups, l = lines({ ...base, groups });
  const fails = straightFails(l), clean = cleanRun(l), room = Math.max(fails, failsWithin(fails, l));
  const all = read.rows ? verdict(read.rows) : null, mean = read.rows ? average(read.rows) : null;
  const short = (n: number) => Math.min(n, 24);
  const command = `python3 flight_gate.py counts.csv --expected flights.txt${NORMAL[normal] === 1 ? "" : ` --normal ${+(NORMAL[normal] / 100).toFixed(4)}`}${BROKEN[broken] === 50 ? "" : ` --broken ${BROKEN[broken] / 100}`}`;

  return (
    <section className={styles.rule} aria-labelledby="rule">
      <h2 id="rule">One rule, three answers</h2>
      <p className={styles.lead}>Ask each flight on its own. If one is broken, stop. If all are clear, go on. The third answer is one that an average cannot give: not enough people have tried it yet.</p>
      <p className={styles.lead}>The more flights you watch, the more failures it needs, so that bad luck does not stop you. With {groups === 1 ? "one name" : `${groups} names`}, it is this:</p>
      <dl className={styles.three}>
        <div><dt>Stop</dt><dd><Seats row={"x".repeat(short(fails)) + "-".repeat(short(room) - short(fails))} />{fails} failures {room > fails ? `within the first ${room} tries` : "in a row"}</dd></div>
        <div><dt>Clear</dt><dd><Seats row={"o".repeat(short(clean))} />{clean} tries without a failure</dd></div>
        <div><dt>Wait</dt><dd><Seats row={`o${"-".repeat(short(clean) - 1)}`} />Anything in between, and every flight that nobody has tried</dd></div>
      </dl>
      <div className={styles.bench}>
        <div className={styles.input}>
          <label htmlFor="table">Try it with your own counts. Nothing leaves this page.</label>
          <textarea id="table" spellCheck={false} rows={12} value={text} onChange={(e) => setText(e.target.value)} aria-describedby="hint" />
          <p id="hint">A flight is only one way to cut it. Station, language, app version and payment type work the same way.</p>
          <div className={styles.dials}>
            <label><span>Normal failures: <b>{NORMAL[normal]}%</b></span>
              <input type="range" min={0} max={NORMAL.length - 1} value={normal} aria-valuetext={`${NORMAL[normal]}%`} onChange={(e) => setNormal(Number(e.target.value))} /></label>
            <label><span>Broken means at least <b>{BROKEN[broken]}%</b> fail</span>
              <input type="range" min={0} max={BROKEN.length - 1} value={broken} aria-valuetext={`${BROKEN[broken]}%`} onChange={(e) => setBroken(Number(e.target.value))} /></label>
          </div>
        </div>
        <div className={styles.output} aria-live="polite">
          {read.rows && all ? (
            <>
              <p className={styles.verdict} data-is={all}><strong>{SAY[all]}.</strong> {all === "stop" ? "Roll the release back." : all === "wait" ? "Some flights need more tries." : "Every flight is fine."}{mean !== null ? ` The average alone says ${(100 * mean).toFixed(1)}%.` : ""}</p>
              <div className={styles.scroll} tabIndex={0} role="region" aria-label="Answer for each flight">
                <table>
                  <thead><tr><th scope="col">Name</th><th scope="col">Worked</th><th scope="col">Failed</th><th scope="col">Answer</th></tr></thead>
                  <tbody>{read.rows.slice(0, 200).map((r) => (
                    <tr key={r.name} data-is={r.answer}><th scope="row">{r.name}</th><td>{r.worked}</td><td>{r.failed}</td><td>{SAY[r.answer]}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              {read.rows.length > 200 ? <p>The first 200 of {read.rows.length} are shown.</p> : null}
            </>
          ) : <p className={styles.problem}>{read.problem}</p>}
        </div>
      </div>
      <div className={styles.take}>
        <div>
          <h3>Put it in your pipeline</h3>
          <p>One Python file without extra packages. It ends with 0 for clear, 1 for stop and 3 for wait, so the pipeline only goes on when every flight is clear.</p>
          <a className={styles.get} href="/demos/ask-every-flight/flight_gate.py" download>Download flight_gate.py</a>
        </div>
        <pre tabIndex={0}><code>{`# a step in GitHub Actions
- name: Ask every flight
  run: |
    ${command.replace(" --expected", " \\\n      --expected").replace(" --normal", " \\\n      --normal").replace(" --broken", " \\\n      --broken")}`}</code></pre>
      </div>
    </section>
  );
}
