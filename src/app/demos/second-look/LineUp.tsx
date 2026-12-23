"use client";

import { useState } from "react";
import { duration } from "./lib/cv.ts";
import { requirement, type Applicant, type Result, type Rule, type RuleId } from "./lib/screen.ts";
import styles from "./look.module.css";

interface Props {
  people: Applicant[];
  rules: Rule[];
  results: Map<string, Result>;
  stopped: Map<RuleId, Applicant[]>;
  cut: number;
  onCut: (n: number) => void;
  chosen: string;
  onChoose: (id: string) => void;
  onAdd: (cv: string) => void;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function LineUp({ people, rules, results, stopped, cut, onCut, chosen, onChoose, onAdd }: Props) {
  const [text, setText] = useState("");
  const order = [...people].sort((a, b) => {
    const x = results.get(a.id)!;
    const y = results.get(b.id)!;
    return Number(y.shortlisted) - Number(x.shortlisted) || y.score - x.score || a.name.localeCompare(b.name);
  });
  const rank = new Map(order.map((p, i) => [p.id, i]));
  const passed = people.filter((p) => results.get(p.id)!.shortlisted).length;
  const single = new Set([...stopped.values()].flat().map((p) => p.id)).size;

  const lacks = (id: RuleId, p: Applicant) => (id === "years" ? `Has ${duration(p.cv.months)}` : `No ${requirement(rules.find((x) => x.id === id)!)}`);
  const why = (r: Result, p: Applicant) =>
    r.shortlisted ? "Shortlist"
      : r.blockedBy.length ? r.blockedBy.map((id) => lacks(id, p)).join(", ")
        : `${cut - r.score} ${cut - r.score === 1 ? "point" : "points"} short`;

  return (
    <section className={styles.lineup} aria-labelledby="lineup" style={{ "--cut": cut / 100 } as React.CSSProperties}>
      <h2 id="lineup">{count(passed, "person passes", "people pass")}, {people.length - passed} {people.length - passed === 1 ? "does" : "do"} not</h2>
      <p className={styles.sub} aria-live="polite">{single ? `${single} of them would pass by meeting one more rule.` : "Nobody is one rule away from passing."}</p>

      <div className={styles.scale}>
        <label htmlFor="cut">Pass mark <b>{cut}</b></label>
        <div className={styles.slider}><input id="cut" type="range" min={0} max={100} value={cut} onChange={(e) => onCut(Number(e.target.value))} /></div>
      </div>
      <ol className={styles.rows} style={{ "--count": people.length } as React.CSSProperties}>
        {people.map((p) => {
          const r = results.get(p.id)!;
          return (
            <li key={p.id} style={{ "--rank": rank.get(p.id), "--score": r.score / 100 } as React.CSSProperties} data-in={r.shortlisted} data-blocked={r.blockedBy.length > 0}>
              <button type="button" aria-pressed={p.id === chosen} onClick={() => onChoose(p.id)}>
                <span className={styles.name}>{p.name}</span>
                <span className={styles.track}><i>{r.score}</i></span>
                <span className={styles.why}>{why(r, p)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <details className={styles.add}>
        <summary>Try it with your own CV text</summary>
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAdd(text); }}>
          <label htmlFor="own">Name on the first line, then one job per line with its dates, for example &ldquo;Developer, Some Company, 03/2022 to present&rdquo;. It stays in your browser.</label>
          <textarea id="own" rows={7} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" disabled={!text.trim()}>Add to the list</button>
        </form>
      </details>
    </section>
  );
}
