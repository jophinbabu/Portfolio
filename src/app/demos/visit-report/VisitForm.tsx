"use client";

import { Mic, Square } from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { readDictation, type Readings, type Task } from "./lib/dictation.ts";
import { alerts, type Plan, type Visit } from "./lib/report.ts";
import styles from "./visit.module.css";

const SAMPLES = [
  { name: "Good visit", text: "Pain is three, she walked fifty metres with the frame. Blood pressure one thirty over eighty, temperature thirty six point nine, oxygen ninety eight. Exercises done, gave paracetamol, and the wound is clean." },
  { name: "Something forgotten", text: "She walked forty five metres today. Blood pressure one twenty eight over seventy eight, oxygen ninety seven. Exercises done. Medicine given." },
  { name: "Needs the doctor", text: "Pain is seven, walked fifteen metres only. Blood pressure one seventy over ninety five, temperature thirty eight point four, oxygen ninety three. She refused the exercises, gave paracetamol, wound looks red." },
];
const TASKS: [Task, string][] = [["exercises", "Exercises done"], ["medicine", "Medicine given"], ["wound", "Wound checked"]];

interface Recognition { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
type Maker = new () => Recognition;
const speech = (): Maker | null => {
  const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const never = () => () => {};

interface Props { plan: Plan; number: number; saved: boolean; onSave: (v: Visit) => void; onUndo: () => void }

export default function VisitForm({ plan, number, saved, onSave, onUndo }: Props) {
  const [text, setText] = useState(SAMPLES[0].text);
  const [typed, setTyped] = useState<Partial<Readings>>({});
  const [ticks, setTicks] = useState<Partial<Record<Task, boolean>>>({});
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const canSpeak = useSyncExternalStore(never, () => Boolean(speech()), () => false);

  const heard = useMemo(() => readDictation(text), [text]);
  const readings: Readings = { ...heard.readings, ...typed };
  const isDone = (t: Task) => ticks[t] ?? heard.done.includes(t);
  const warnings = alerts(readings, plan);

  const load = (value: string) => { setText(value); setTyped({}); setTicks({}); setProblem(""); };
  const speak = () => {
    if (listening) return recognition.current?.stop();
    const Maker = speech();
    if (!Maker) return;
    const r = new Maker();
    recognition.current = r;
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => setText(Array.from(e.results, (x) => x[0].transcript.trim()).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => { setListening(false); setProblem("The microphone is not available. Type the note instead."); };
    load("");
    r.start();
    setListening(true);
  };
  const type = (key: keyof Readings, value: string) => setTyped((t) => ({ ...t, [key]: value === "" || Number.isNaN(Number(value)) ? null : Number(value) }));

  const field = (key: keyof Readings, name: string, unit: string) => (
    <div className={styles.field} data-missing={readings[key] === null}>
      <label htmlFor={`f-${key}`}>{name}</label>
      <span>
        <input id={`f-${key}`} inputMode="decimal" value={readings[key] ?? ""} placeholder="Not heard" onChange={(e) => type(key, e.target.value)} disabled={saved} />
        {key === "systolic" && <> / <input aria-label="Blood pressure, lower number" inputMode="numeric" value={readings.diastolic ?? ""} onChange={(e) => type("diastolic", e.target.value)} disabled={saved} /></>}
        <small>{unit}</small>
      </span>
    </div>
  );

  return (
    <section className={styles.bedside} aria-labelledby="bedside">
      <h2 id="bedside">Visit {number}, at the bedside</h2>
      <p className={styles.sub}>{plan.patient}. {plan.reason}.</p>

      <div className={styles.samples} role="group" aria-label="Sample notes">
        {SAMPLES.map((s) => <button key={s.name} type="button" aria-pressed={text === s.text} disabled={saved} onClick={() => load(s.text)}>{s.name}</button>)}
      </div>
      <label className={styles.noteLabel} htmlFor="note">What happened on this visit?</label>
      <textarea id="note" className={styles.note} value={text} rows={6} disabled={saved} spellCheck={false} onChange={(e) => setText(e.target.value)} placeholder="Say or type the visit in your own words" />
      {canSpeak && !saved && (
        <button type="button" className={styles.speak} data-on={listening} onClick={speak}>
          {listening ? <Square size={18} aria-hidden /> : <Mic size={18} aria-hidden />}{listening ? "Stop" : "Speak"}
        </button>
      )}
      {problem && <p className={styles.problem} role="alert">{problem}</p>}

      <div className={styles.fields}>
        {field("pain", "Pain, 0 to 10", "")}
        {field("walked", "Walked", "m")}
        {field("systolic", "Blood pressure", "")}
        {field("temperature", "Temperature", "°C")}
        {field("oxygen", "Oxygen", "%")}
      </div>
      <fieldset className={styles.tasks} disabled={saved}>
        <legend>Care given</legend>
        {TASKS.map(([t, name]) => (
          <label key={t}><input type="checkbox" checked={isDone(t)} onChange={(e) => setTicks((x) => ({ ...x, [t]: e.target.checked }))} />{name}{!isDone(t) && heard.notDone.includes(t) && <em>said no</em>}</label>
        ))}
      </fieldset>

      {warnings.length > 0 && (
        <div className={styles.call} role="alert">
          <h3>Call the doctor before you leave</h3>
          <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <p>Limits set by the doctor for this patient.</p>
        </div>
      )}

      {saved ? (
        <p className={styles.saved}>Visit {number} is saved. <button type="button" onClick={onUndo}>Change it</button></p>
      ) : (
        <button type="button" className={styles.save} onClick={() => { recognition.current?.stop(); onSave({ ...readings, number, date: "23 Dec", nurse: "Nurse Anu", words: text.trim(), done: TASKS.map(([t]) => t).filter(isDone), addedLater: [] }); }}>
          Save visit {number}
        </button>
      )}
    </section>
  );
}
