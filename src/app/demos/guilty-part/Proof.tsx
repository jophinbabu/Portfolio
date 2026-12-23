"use client";

import { useEffect, useState } from "react";
import { trial, type Score, type Way } from "./lib/detective";
import { FAULTS } from "./lib/machine";
import styles from "./part.module.css";

const TIMES = 4000, SEED = 7;
const WAYS: { id: Way; name: string }[] = [{ id: "best", name: "Best question first" }, { id: "list", name: "Same questions from a fixed list" }, { id: "none", name: "No questions, send the usual part" }];

/** Breaks the crane 4,000 times in the visitor's browser and counts how often the first part was the right one. */
export default function Proof() {
  const [scores, setScores] = useState<Score[] | null>(null);
  useEffect(() => { const id = window.setTimeout(() => setScores(WAYS.map((w) => trial(w.id, TIMES, SEED, FAULTS))), 400); return () => clearTimeout(id); }, []);
  return (
    <section className={styles.proof} aria-labelledby="proof">
      <div>
        <h2 id="proof">Is the first part the right one?</h2>
        <p>A wrong part means a second drive to the site. This page just broke the crane {TIMES.toLocaleString("en")} times to compare three ways. One answer in twenty is wrong, and one in twelve is &ldquo;not sure&rdquo;.</p>
      </div>
      <ul>
        {WAYS.map((w, i) => { const s = scores?.[i]; return (
          <li key={w.id} data-best={i === 0}>
            <span>{w.name}</span>
            <i aria-hidden="true"><u style={{ width: `${s ? s.right * 100 : 0}%` }} /></i>
            <b>{s ? `${Math.round(s.right * 100)}%` : " "}</b>
            <small>{s ? (s.questions ? `${s.questions.toFixed(1)} questions on average` : "no questions") : " "}</small>
          </li>
        ); })}
      </ul>
    </section>
  );
}
