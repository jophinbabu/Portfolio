"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Calendar, { TONES } from "./Calendar";
import Dishes from "./Dishes";
import Paper from "./Paper";
import Raw from "./Raw";
import { clean, messy } from "./lib/clean";
import type { Cleaned } from "./lib/clean";
import { FIXES, MATERIALS, repair, run } from "./lib/mold";
import type { Fix, Material } from "./lib/mold";
import { cause, dateOf, num } from "./lib/story";
import styles from "./wet.module.css";

const SECONDS = 9;
export default function Lab() {
  const [sample] = useState(() => { const text = messy(); return { text, done: clean(text) as Cleaned }; }), [file, setFile] = useState<{ name: string; text: string } | null>(null), [cleaned, setCleaned] = useState<Cleaned>(sample.done), [materials, setMaterials] = useState<Record<string, Material>>({}), [fixes, setFixes] = useState<ReadonlySet<Fix>>(new Set()), [hour, setHour] = useState(() => sample.done.log.t.length - 1), [playing, setPlaying] = useState(false), [chosen, setChosen] = useState(3), [problem, setProblem] = useState("");
  const base = useMemo(() => ({ ...cleaned.log, places: cleaned.log.places.map((p) => ({ ...p, material: materials[p.name] ?? p.material })) }), [cleaned, materials]), log = useMemo(() => repair(base, fixes), [base, fixes]), plain = useMemo(() => base.places.map((p) => run(base, p)), [base]), results = useMemo(() => (fixes.size ? log.places.map((p) => run(log, p)) : plain), [log, plain, fixes]);
  const n = log.t.length, at = Math.min(chosen, log.places.length - 1), place = log.places[at], r = results[at], why = cause(log, place, r), end = useRef(n), from = useRef(0); useEffect(() => { end.current = n; }, [n]);
  useEffect(() => { if (!playing) return; let id = 0, start = 0; const step = (t: number) => { start ||= t; const h = Math.min(end.current - 1, Math.round(from.current + ((t - start) / 1000 / SECONDS) * end.current)); setHour(h); if (h >= end.current - 1) setPlaying(false); else id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id); }, [playing]);
  // The summer plays once by itself, unless the visitor prefers calm pages.
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setTimeout(() => { from.current = 0; setPlaying(true); }, 500); return () => clearTimeout(t); }, []);
  const play = () => { if (playing) return setPlaying(false); from.current = hour >= n - 1 ? 0 : hour; setPlaying(true); }, move = (h: number) => { setPlaying(false); setHour(h); }, toggle = (f: Fix) => { const s = new Set(fixes); if (!s.delete(f)) s.add(f); setFixes(s); setPlaying(false); setHour(n - 1); };
  const take = (name: string, text: string) => { const c = clean(text); if ("problem" in c) { setProblem(c.problem); return; } setProblem(""); setPlaying(false); setCleaned(c); setFile({ name, text }); setMaterials({}); setFixes(new Set()); setChosen(Math.min(3, c.log.places.length - 1)); setHour(c.log.t.length - 1); }, back = () => { setCleaned(sample.done); setFile(null); setProblem(""); setMaterials({}); setFixes(new Set()); setChosen(3); setHour(sample.done.log.t.length - 1); };
  return (
    <>
      <section className={styles.lab} aria-label="Four places, one summer">
        <div className={styles.top}><h1>{file ? "Your log, with one dish for every place." : "The wettest place is not the one that grows mold."}</h1><p>{file ? `${file.name} covers ${num(n / 24)} days.` : "Sensors watched one bedroom in Dubai for 120 days."} Each dish stands for one place, and grows what <a href="https://www.ashrae.org/file%20library/technical%20resources/standards%20and%20guidelines/standards%20addenda/160_2009_e_201601209.pdf" target="_blank" rel="noopener noreferrer">ASHRAE 160</a> says would grow there, hour by hour. The rings are weeks.</p></div>
        <Dishes log={log} results={results} before={fixes.size ? plain : null} hour={Math.min(hour, n - 1)} chosen={at} choose={setChosen} />
        <div className={styles.rail}>
          <button type="button" className={styles.play} onClick={play}>{playing ? "Stop" : hour >= n - 1 ? file ? "Play it again" : "Play the summer again" : "Go on"}</button>
          <fieldset className={styles.fixes}><legend>What would have helped?</legend>{(Object.keys(FIXES) as Fix[]).filter((f) => !file || f === "colder" || f === "dry").map((f) => <button key={f} type="button" aria-pressed={fixes.has(f)} onClick={() => toggle(f)}>{FIXES[f].name}</button>)}</fieldset>
          <p className={styles.fine} aria-live="polite">{fixes.size ? [...fixes].map((f) => FIXES[f].what).join(" ") : "Press one. The same days run again, and the dishes show the difference."}</p>
        </div>
        <div className={styles.bench}>
          <div className={styles.time}>
            <div className={styles.head}><p><b>{dateOf(log, Math.min(hour, n - 1))}</b> {place.name}</p><p className={styles.key}><i style={{ background: TONES[2] }} />water <i style={{ background: TONES[1] }} />damp enough for mold <i style={{ background: TONES[0] }} />dry</p></div>
            <Calendar log={log} result={r} hour={Math.min(hour, n - 1)} move={move} name={place.name} />
          </div>
          <div className={styles.cause} aria-live="polite"><h2>{why.title}</h2><p>{why.why}</p><p>{why.next}</p><label>Material <select value={place.material} onChange={(e) => setMaterials({ ...materials, [place.name]: e.target.value as Material })}>{(Object.keys(MATERIALS) as Material[]).map((m) => <option key={m} value={m}>{MATERIALS[m].name}</option>)}</select></label></div>
        </div>
        <p className={styles.fine}>{num(r.known)} of {num(n)} hours known. The changes are simple assumptions, so read them as a direction and not as a promise. {file ? "" : "The room and its readings are invented."}</p>
      </section>
      <Raw text={file?.text ?? sample.text} name={file?.name ?? "bedroom-export.csv"} cleaned={cleaned} own={!!file} problem={problem} take={take} back={back} />
      <Paper log={base} results={plain} own={!!file} />
    </>
  );
}
