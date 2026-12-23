"use client";

import { useState } from "react";
import Trend from "./Trend";
import type { Readings } from "./lib/dictation.ts";
import { FIELD, extensionLetter, missing, outcome, summary, type Plan, type Visit } from "./lib/report.ts";
import styles from "./visit.module.css";

interface Props { plan: Plan; visits: Visit[]; onComplete: (visit: number, field: keyof Readings, value: number) => void; justSaved: boolean }

const RANGE: Record<keyof Readings, [number, number]> = { pain: [0, 10], walked: [0, 999], systolic: [60, 260], diastolic: [30, 160], temperature: [33, 43], oxygen: [50, 100] };

export default function Report({ plan, visits, onComplete, justSaved }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [letter, setLetter] = useState(false);
  const [copied, setCopied] = useState("");

  const o = outcome(visits, plan);
  const gaps = visits.flatMap((v) => missing(v).map((field) => ({ visit: v, field })));
  const slots = Math.min(18, Math.max(plan.approved, visits.length + (o.needed ?? 0)));
  const left = gaps.length + (reviewed ? 0 : 1);
  const late = visits.some((v) => v.addedLater.length > 0);
  const text = extensionLetter(visits, plan, reviewed);
  const cell = (v: Visit, key: keyof Readings, shown: string) => (v[key] === null ? <mark>missing</mark> : <>{shown}{v.addedLater.includes(key) && <sup>*</sup>}</>);

  return (
    <div className={styles.office}>
      <section className={styles.paper} aria-labelledby="report">
        <p className={styles.sample}>Sample from a concept demo by Jophin Babu. Invented patient, not a medical record.</p>
        <header className={styles.paperHead}>
          <div>
            <h2 id="report">Progress report</h2>
            <p>{plan.patient}. {plan.reason}.</p>
          </div>
          <p className={styles.used}><b>{o.used} of {plan.approved}</b> visits used, approved until {plan.until}{reviewed && <><br />Reviewed by the treating doctor</>}</p>
        </header>

        <div className={styles.outcome} aria-live="polite">
          <h3>{o.title}</h3>
          <p>{o.text}</p>
          {o.extra > 0 && <button type="button" aria-expanded={letter} onClick={() => setLetter(!letter)}>{letter ? "Hide the request" : "Write the request"}</button>}
        </div>
        {letter && o.extra > 0 && (
          <div className={styles.letter}>
            <pre>{text}</pre>
            <button type="button" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(text), () => setCopied(""))}>{copied === text ? "Copied" : "Copy the request"}</button>
          </div>
        )}

        <Trend visits={visits} plan={plan} field="walked" slots={slots} active={active} onActive={setActive} justSaved={justSaved} />
        <Trend visits={visits} plan={plan} field="pain" slots={slots} active={active} onActive={setActive} justSaved={justSaved} />
        <p className={styles.axis}>Visit number. The dotted line is an estimate at the present pace.</p>

        <h3 className={styles.sumTitle}>Summary</h3>
        <p className={styles.summary}>{summary(visits, plan)}</p>

        <div className={styles.scroll}>
          <table>
            <thead><tr><th>Visit</th><th>Pain</th><th>Walked</th><th>BP</th><th>Temp.</th><th>Oxygen</th></tr></thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.number} data-active={active === v.number} onMouseEnter={() => setActive(v.number)} onMouseLeave={() => setActive(null)}>
                  <th scope="row">{v.number} <small>{v.date}<span>, {v.nurse}</span></small></th>
                  <td>{cell(v, "pain", `${v.pain}`)}</td>
                  <td>{cell(v, "walked", `${v.walked} m`)}</td>
                  <td>{cell(v, "systolic", `${v.systolic}/${v.diastolic ?? "?"}`)}</td>
                  <td>{cell(v, "temperature", `${v.temperature}`)}</td>
                  <td>{cell(v, "oxygen", `${v.oxygen}%`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {late && <p className={styles.late}>* Added after the visit.</p>}
      </section>

      <section className={styles.checks} aria-labelledby="checks">
        <h2 id="checks">{left === 0 ? "Ready to send" : "Before you send"}</h2>
        <ul>
          {gaps.map(({ visit, field }) => <Gap key={`${visit.number}-${field}`} visit={visit} field={field} onComplete={onComplete} />)}
          <li><label><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />The doctor has reviewed this report</label></li>
        </ul>
        <button type="button" className={styles.save} disabled={left > 0} onClick={() => window.print()}>Print or save as PDF</button>
        {left > 0 && <p className={styles.sub}>{left === 1 ? "One thing is" : `${left} things are`} still open.</p>}
      </section>
    </div>
  );
}

function Gap({ visit, field, onComplete }: { visit: Visit; field: keyof Readings; onComplete: Props["onComplete"] }) {
  const [value, setValue] = useState("");
  const [lo, hi] = RANGE[field];
  const n = Number(value);
  const ok = value !== "" && n >= lo && n <= hi;
  return (
    <li>
      <form onSubmit={(e) => { e.preventDefault(); if (ok) onComplete(visit.number, field, n); }}>
        <span>Visit {visit.number} has no {FIELD[field]}. Ask {visit.nurse}.</span>
        <span className={styles.add}>
          <input inputMode="decimal" aria-label={`${FIELD[field]} for visit ${visit.number}, ${lo} to ${hi}`} placeholder={`${lo} to ${hi}`} value={value} onChange={(e) => setValue(e.target.value)} />
          <button type="submit" disabled={!ok}>Add</button>
        </span>
      </form>
    </li>
  );
}
