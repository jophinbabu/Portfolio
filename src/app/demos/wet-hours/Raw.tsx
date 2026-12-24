"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Cleaned, Kind } from "./lib/clean";
import { num } from "./lib/story";
import styles from "./wet.module.css";

const ROW = 24, SHOWN = 15;
/** The file as it arrived, with the lines that needed work. Only the lines in sight are in the page. */
export default function Raw({ text, name, cleaned, own, problem, take, back }: { text: string; name: string; cleaned: Cleaned; own: boolean; problem: string; take: (name: string, text: string) => void; back: () => void }) {
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [kind, setKind] = useState<Kind | null>(null), [step, setStep] = useState(0), lines = useMemo(() => text.split(/\r\n|\n|\r/), [text]), marks = useMemo(() => { const m = new Map<number, Kind>(); for (const n of cleaned.notes) for (const l of n.lines) if (!m.has(l)) m.set(l, n.kind); return m; }, [cleaned]);
  const go = (k: Kind) => { const l = cleaned.notes.find((n) => n.kind === k)!.lines, next = k === kind ? nextGroup(l, step) : 0; setKind(k); setStep(next); box.current?.scrollTo({ top: Math.max(0, (l[next] - 5) * ROW) }); }, first = Math.max(0, Math.floor(top / ROW) - 4), some = lines.slice(first, first + SHOWN + 12);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [text]);
  const read = async (f?: File) => { if (f) take(f.name, await f.text()); }, save = () => { const u = URL.createObjectURL(new Blob([text], { type: "text/csv" })), a = document.createElement("a"); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  return (
    <section className={styles.raw} aria-labelledby="raw">
      <div className={styles.intro}><h2 id="raw">{cleaned.notes.length ? "The file was not that clean" : "This file was clean"}</h2><p>{own ? "This is your file" : "Demos run on tidy data. Real exports don't. This is the file behind the dishes"}, with {num(cleaned.lines)} lines.{cleaned.notes.length ? " Everything that could be proven was repaired. The rest was dropped and counted, and no gap was filled with a guess." : ""}</p></div>
      <div className={styles.file}>
        <p className={styles.name}>{name}</p>
        <div className={styles.lines} ref={box} onScroll={(e) => setTop(e.currentTarget.scrollTop)} tabIndex={0} role="region" aria-label="Lines of the file" style={{ height: ROW * SHOWN }}><div style={{ height: lines.length * ROW }}><ol start={first + 1} style={{ transform: `translateY(${first * ROW}px)` }}>{some.map((l, i) => { const no = first + i + 1, m = marks.get(no); return <li key={no} className={m ? (m === kind || !kind ? styles.hot : styles.warm) : ""} style={{ height: ROW }}><span>{no}</span>{l || " "}</li>; })}</ol></div></div>
      </div>
      <div className={styles.repairs}>
        {cleaned.notes.length ? <ul>{cleaned.notes.map((n) => <li key={n.kind}><button type="button" aria-pressed={kind === n.kind} onClick={() => go(n.kind)}>{n.text}</button></li>)}</ul> : <p>Nothing to repair in this file.</p>}
        <p className={styles.fine}>{num(cleaned.used)} hours were used. Press a line to see it in the file.</p>
        <div className={styles.row}><label className={styles.main}>Use your own log<input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} /></label>{own ? <button type="button" onClick={back}>Back to the example</button> : <button type="button" onClick={save}>Save this file</button>}</div>
        {problem && <p className={styles.problem} role="alert">{problem}</p>}
        <p className={styles.fine}>It needs a time, a room temperature and a humidity column. More temperature columns become more dishes, up to four. Your file stays in this browser.</p>
      </div>
    </section>
  );
}
/** The next line that is not directly after the one before, so one press skips a whole block. */
function nextGroup(l: number[], i: number) { let k = i + 1; while (k < l.length && l[k] - l[k - 1] <= 2) k++; return k < l.length ? k : 0; }
