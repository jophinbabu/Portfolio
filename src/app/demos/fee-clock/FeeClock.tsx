"use client";

import { useEffect, useMemo, useState } from "react";
import Bank from "./Bank";
import Board from "./Board";
import Detail from "./Detail";
import TermsBar from "./TermsBar";
import { apply, type Part } from "./lib/bank.ts";
import { TERMS, aed, billed, comingUp, long, short, total, type Day, type Placement, type Standing, type Terms } from "./lib/fee.ts";
import { FROM, PLACEMENTS, TO, TODAY } from "./lib/sample.ts";
import styles from "./clock.module.css";

const STATES: { key: keyof Standing; name: string; note: string }[] = [
  { key: "safe", name: "Safe", note: "Paid, and nothing can go back" },
  { key: "refundable", name: "At risk", note: "Paid, but refunded if the candidate leaves" },
  { key: "due", name: "Waiting", note: "Invoice sent, not due yet" },
  { key: "overdue", name: "Late", note: "Past the due date" },
  { key: "giveBack", name: "Give back", note: "The candidate left" },
];

export default function FeeClock() {
  const [placements, setPlacements] = useState<Placement[]>(PLACEMENTS);
  const [terms, setTerms] = useState<Terms>(TERMS);
  const [on, setOn] = useState<Day>(TODAY);
  const [running, setRunning] = useState(false);
  const [chosen, setChosen] = useState("d");
  const [news, setNews] = useState("");

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const d = Math.min(TO, FROM + Math.floor((now - start) / 30));
      setOn(d);
      if (d < TO) frame = requestAnimationFrame(step);
      else setRunning(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const sum = useMemo(() => total(placements, terms, on), [placements, terms, on]);
  const next = useMemo(() => comingUp(placements, terms, on), [placements, terms, on]);
  const person = placements.find((p) => p.id === chosen) ?? placements[0];
  const who = (id: string) => placements.find((p) => p.id === id)!;
  const pick = (d: Day) => { setRunning(false); setOn(d); };
  const record = (parts: Part[]) => {
    const after = apply(placements, parts);
    const now = total(after, terms, on);
    const said = [now.safe > sum.safe && `${aed(now.safe - sum.safe)} is now safe`, now.refundable > sum.refundable && `${aed(now.refundable - sum.refundable)} is at risk until its guarantee ends`].filter(Boolean);
    setNews(`Recorded. ${said.join(" and ") || "The invoice is updated"}.`);
    setPlacements(after);
    setChosen(parts[0].id);
  };
  const changed = placements !== PLACEMENTS || terms !== TERMS;

  return (
    <div data-clarity-mask="true">
      <section className={styles.sheet} aria-labelledby="now">
        <div className={styles.now}>
          <h2 id="now"><span>On {long(on)}</span> <b>{aed(sum.safe)}</b> <span>of {aed(billed(sum))} billed is safe to count</span></h2>
          <div className={styles.next}>
            <h3>Coming up</h3>
            {next.length ? (
              <ul>
                {next.map((c) => (
                  <li key={`${c.id}${c.day}`}>
                    <b>{short(c.day)}</b>
                    <span>{c.kind === "safe" ? `${aed(c.amount)} becomes safe` : c.kind === "late" ? `${aed(c.amount)} is late if ${who(c.id).client} has not paid` : `${who(c.id).role} starts at ${who(c.id).client}`}</span>
                  </li>
                ))}
              </ul>
            ) : <p>Nothing more will change.</p>}
          </div>
        </div>
        <ul className={styles.legend}>
          {STATES.filter((s) => s.key !== "giveBack" || sum.giveBack > 0).map((s) => (
            <li key={s.key}><i data-state={s.key} aria-hidden /><b>{s.name}</b> <span>{aed(sum[s.key])}</span><small>{s.note}</small></li>
          ))}
        </ul>
        <Board placements={placements} terms={terms} on={on} onDay={pick} chosen={person.id} onChoose={setChosen} />
        <div className={styles.controls}>
          <button type="button" className={styles.primary} onClick={() => setRunning(!running)}>{running ? "Stop the clock" : "Run the clock"}</button>
          {on !== TODAY && !running && <button type="button" className={styles.secondary} onClick={() => pick(TODAY)}>Back to today</button>}
          {changed && <button type="button" className={styles.secondary} onClick={() => { setPlacements(PLACEMENTS); setTerms(TERMS); setChosen("d"); setNews(""); pick(TODAY); }}>Reset the sample</button>}
        </div>
        <TermsBar terms={terms} onChange={setTerms} />
      </section>

      <div className={styles.pair}>
        <Bank placements={placements} terms={terms} onRecord={record} news={news} />
        <Detail
          key={person.id}
          person={person}
          placements={placements}
          terms={terms}
          on={on}
          onLeft={(left) => setPlacements((all) => all.map((p) => (p.id === person.id ? { ...p, left } : p)))}
          onAdd={(p) => { setPlacements((all) => [...all, p]); setChosen(p.id); }}
        />
      </div>
    </div>
  );
}
