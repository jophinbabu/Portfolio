"use client";

import { Minus, Plus } from "lucide-react";
import { otherWords, type Applicant, type Rule, type RuleId } from "./lib/screen.ts";
import styles from "./look.module.css";

interface Props {
  rules: Rule[];
  people: Applicant[];
  stopped: Map<RuleId, Applicant[]>;
  onChange: (id: RuleId, over: Partial<Rule>) => void;
  onChoose: (person: string) => void;
  onReset: (() => void) | null;
}

export default function Rules({ rules, people, stopped, onChange, onChoose, onReset }: Props) {
  return (
    <section className={styles.rules} aria-labelledby="rules">
      <div className={styles.titleRow}>
        <h2 id="rules">The rules</h2>
        {onReset && <button type="button" className={styles.plain} onClick={onReset}>Reset</button>}
      </div>
      <ul>
        {rules.map((r) => {
          const alone = stopped.get(r.id) ?? [];
          return (
            <li key={r.id} className={styles.rule}>
              <div className={styles.ruleHead}>
                <h3>{r.years === undefined ? r.name : `${r.years} ${r.years === 1 ? "year" : "years"} of work`}</h3>
                <label><input type="checkbox" checked={r.must} onChange={(e) => onChange(r.id, { must: e.target.checked })} />Must have</label>
              </div>
              {r.years !== undefined && (
                <div className={styles.years} role="group" aria-label="Years of work asked for">
                  <button type="button" aria-label="One year less" disabled={r.years <= 1} onClick={() => onChange(r.id, { years: r.years! - 1 })}><Minus size={16} aria-hidden /></button>
                  <button type="button" aria-label="One year more" disabled={r.years >= 8} onClick={() => onChange(r.id, { years: r.years! + 1 })}><Plus size={16} aria-hidden /></button>
                </div>
              )}
              {r.words.length > 0 && <p className={styles.accepts}>Accepts {r.words.map((w) => `“${w}”`).join(", ")}</p>}
              {otherWords(r, people).map(({ word, people: found }) => (
                <button key={word} type="button" className={styles.also} onClick={() => onChange(r.id, { words: [...r.words, word] })}>
                  Also accept &ldquo;{word}&rdquo; <small>{found.length === 1 ? `in ${found[0].name}'s CV` : `in ${found.length} CVs`}</small>
                </button>
              ))}
              <label className={styles.weight}>
                <span>Weight</span>
                <input type="range" min={0} max={40} step={5} value={r.weight} onChange={(e) => onChange(r.id, { weight: Number(e.target.value) })} aria-label={`Weight of ${r.name}`} />
                <output>{r.weight}</output>
              </label>
              {alone.length > 0 && (
                <p className={styles.pencil}>
                  With this,{" "}
                  {alone.map((p, i) => <span key={p.id}>{i > 0 && (i === alone.length - 1 ? " and " : ", ")}<button type="button" onClick={() => onChoose(p.id)}>{p.name}</button></span>)}{" "}
                  would pass
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
