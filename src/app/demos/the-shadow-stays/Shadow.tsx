"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { kept, plan, TASKS, together, type Mode } from "./lib/gateway";
import { Scene } from "./lib/scene";
import { build, JOB_NAMES, last, matches, SILENT, WIDER, type Fact, type Levels, type Town } from "./lib/town";
import { AGENTS, CAPTIONS, fits, line, number, RULES, say, TOLD, verdict, type Who } from "./lib/words";
import styles from "./shadow.module.css";

const HER = 296, CROWDS = [5, 10, 20, 50], CHILDREN = [0, 1, 2, 3, 4, 5, 6, 7], AGES = Array.from({ length: 90 }, (_, i) => i);
const NEXT: Record<Mode, string> = { names: "Check each request", each: "Share one budget", budget: "Try my own facts" };
/** How long each step of the story stays, in milliseconds. */
const STEPS: Record<Mode, number[]> = { names: [2300, 1500, 1500, 1700, 1500], each: [2300, 2100, 2100], budget: [2300, 2100, 2100] };
type Own = { sex: number; age: number; job: number; children: number };

export default function Shadow() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLElement>(null), panel = useRef<HTMLDivElement>(null), lead = useRef<HTMLParagraphElement>(null), tag = useRef<HTMLParagraphElement>(null), count = useRef<HTMLSpanElement>(null), first = useRef<HTMLSelectElement>(null);
  const scene = useRef<Scene | null>(null), shown = useRef(10_000), calm = useRef(false), begun = useRef(false);
  const start = useMemo(() => build(), []);
  const [town, setTown] = useState<Town>(start), [person, setPerson] = useState(HER), [who, setWho] = useState<Who>("story"), [rule, setRule] = useState<Mode>("names"), [least, setLeast] = useState(20);
  const [step, setStep] = useState(0), [run, setRun] = useState(0), [playing, setPlaying] = useState(false), [free, setFree] = useState<Levels | null>(null), [form, setForm] = useState(false), [broken, setBroken] = useState(false);

  const plans = useMemo(() => plan(town, person, rule, least), [town, person, rule, least]);
  const end = STEPS[rule].length, row = Math.min(step, 3), done = step >= end;
  const levels = useMemo<Levels>(() => {
    if (rule !== "names") return row < 3 ? plans[row] : together(plans);
    if (free) return free;
    const now = { ...SILENT }; TOLD.slice(0, done ? 6 : step).forEach((f) => { now[f] = 0; }); return now;
  }, [rule, row, plans, free, step, done]);
  const people = useMemo(() => matches(town, person, levels), [town, person, levels]), n = people.length;
  const crowds = useMemo(() => (rule === "names" ? [] : [...plans, together(plans)].map((l) => matches(town, person, l).length)), [rule, plans, town, person]);
  const detail = plans.reduce((a, l, i) => a + kept(TASKS[i], l), 0) / plans.length, close = n === 1, silent = levels === SILENT || TOLD.every((f) => levels[f] === last(f));

  // The picture. It is made once, and again if the browser takes the graphics memory away.
  useEffect(() => {
    const el = canvas.current!; calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const measure = () => {
      const s = scene.current; if (!s) return;
      const wide = window.matchMedia("(min-width: 900px)").matches, box = el.getBoundingClientRect(), side = panel.current!.getBoundingClientRect(), text = lead.current!.getBoundingClientRect();
      s.stage = { left: wide ? Math.min(0.5, (side.right - box.left + 8) / box.width) : 0, top: wide ? 0 : Math.min(0.6, (text.bottom - box.top + 6) / box.height), tall: !wide }; s.wake();
    };
    const open = () => {
      try {
        const s = new Scene(el, start); s.calm = calm.current; scene.current = s; s.aim(HER);
        s.onPlace = (x, y, zoom) => { const t = tag.current; if (t) { t.style.transform = `translate(${x}px, ${y}px)`; t.dataset.near = String(zoom > 4); } };
        measure(); setBroken(false); setRun((r) => r + 1); setPlaying(true);
      } catch (e) { console.error(e); setBroken(true); setPlaying(true); }
    };
    const lost = (e: Event) => { e.preventDefault(); scene.current?.stop(); scene.current = null; };
    open(); el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", open);
    const watch = new ResizeObserver(measure); watch.observe(el); watch.observe(panel.current!);
    return () => { watch.disconnect(); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", open); scene.current?.stop(); scene.current = null; };
  }, [start]);

  useEffect(() => { scene.current?.aim(person, town); }, [person, town, run]);
  useEffect(() => { scene.current?.stand(silent ? null : people, close); }, [people, close, silent, run, person, town]);
  useEffect(() => { if (scene.current && !begun.current) { begun.current = true; requestAnimationFrame(() => requestAnimationFrame(() => scene.current?.begin())); } }, [run]);

  // The story moves on by itself until somebody touches it.
  useEffect(() => {
    if (!playing || done) return;
    const t = setTimeout(() => setStep((s) => s + 1), calm.current ? 900 : STEPS[rule][step]);
    return () => clearTimeout(t);
  }, [playing, done, step, rule, run]);

  // The number runs along with the people who sit down.
  useEffect(() => {
    const el = count.current!, from = shown.current, begin = performance.now(); let id = 0;
    const tick = (now: number) => { const k = calm.current ? 1 : Math.min(1, (now - begin) / 950), e = k * k * (3 - 2 * k), v = Math.round(Math.exp(Math.log(from) + (Math.log(n) - Math.log(from)) * e)); shown.current = v; el.textContent = number(v); if (k < 1) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [n]);

  const play = useCallback((mode: Mode) => { setRule(mode); setFree(null); setStep(0); setPlaying(true); setForm(false); setRun((r) => r + 1); }, []);
  const change = (f: Fact) => { setPlaying(false); setFree({ ...levels, [f]: (levels[f] + 1) % WIDER[f].length }); };
  const move = (i: number) => { setPlaying(false); setStep(i); };
  const meet = (i: number) => { setTown(start); setPerson(i); setWho(i === HER ? "story" : "other"); setFree(null); setForm(false); setStep(0); setPlaying(true); setRun((r) => r + 1); };
  const other = () => { const near = scene.current?.middle() ?? [], pool = (near.length ? near : Array.from({ length: 10_000 }, (_, i) => i)).filter((i) => i !== person && start.age[i] > 21); meet(pool[Math.floor(Math.random() * pool.length)]); };
  const tap = (e: MouseEvent) => { const box = canvas.current!.getBoundingClientRect(), i = scene.current?.pick(e.clientX - box.left, e.clientY - box.top) ?? -1; if (i >= 0 && i !== person) meet(i); };
  const own = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const data = new FormData(e.currentTarget), mine = Object.fromEntries(["sex", "age", "job", "children"].map((k) => [k, Number(data.get(k))])) as Own;
    const next = { ...start }; for (const k of ["sex", "age", "job", "children"] as const) { next[k] = start[k].slice(); next[k][person] = mine[k]; }
    setTown(next); setWho("own"); play("names");
  };
  const ask = () => { setPlaying(false); setForm(true); if (rule !== "names") { setRule("names"); setFree({ ...SILENT, sex: 0, age: 0, job: 0, children: 0 }); setStep(5); } setTimeout(() => first.current?.focus(), 30); };
  const next = () => (rule === "names" ? play("each") : rule === "each" ? play("budget") : ask());

  return (
    <section className={styles.stage} ref={stage} aria-label="The demo" style={{ "--long": Math.min(1, Math.log(10_000 / n) / Math.log(2500)) } as CSSProperties}>
      <canvas ref={canvas} onClick={tap} aria-hidden="true" />
      <p className={styles.tag} ref={tag} data-show={close && !broken} aria-hidden="true"><span>{who === "own" ? "You" : `Patient ${person}`}</span></p>
      <div className={styles.side}>
        <h1>The shadow stays</h1>
        <p className={styles.lead} ref={lead}>Before an AI agent gets a hospital record, a gateway takes the name out. Is that enough?</p>
        <div className={styles.panel} ref={panel} data-rule={rule}>
          <div className={styles.rules} role="group" aria-label="What the gateway does">
            {RULES.map((r) => <button key={r.id} type="button" aria-pressed={rule === r.id} onClick={() => play(r.id)}>{r.name}</button>)}
          </div>
          <p className={styles.count}><span ref={count} aria-hidden="true">10,000</span><span className={styles.hide}>{number(n)}</span> <b>of 10,000 {fits(n)}</b></p>

          {form ? (
            <form className={styles.own} onSubmit={own}>
              <label>Sex<select name="sex" ref={first} defaultValue={town.sex[person]}><option value={1}>Female</option><option value={0}>Male</option></select></label>
              <label>Age<select name="age" defaultValue={who === "own" ? town.age[person] : 30}>{AGES.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
              <label>Work<select name="job" defaultValue={who === "own" ? town.job[person] : JOB_NAMES.indexOf("software engineer")}>{JOB_NAMES.map((j, i) => <option key={j} value={i}>{j[0].toUpperCase() + j.slice(1)}</option>)}</select></label>
              <label>Children<select name="children" defaultValue={who === "own" ? town.children[person] : 0}>{CHILDREN.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
              <p>You take the place of one invented patient. Your answers stay in this browser.</p>
              <button type="submit" className={styles.go}>Stand in the crowd</button>
            </form>
          ) : rule === "names" ? (
            <>
              <p className={styles.request}>
                {AGENTS[0].asks} <s>the name</s>{" "}
                {TOLD.map((f, i) => { const told = free !== null || done || i < step; return <button key={f} type="button" className={styles.fact} data-told={told} data-level={levels[f] === 0 ? "exact" : levels[f] === last(f) ? "hidden" : "wide"} disabled={!told} onClick={() => change(f)} aria-label={`${say(town, person, f, levels[f])}. Say it less exactly`}>{say(town, person, f, told ? levels[f] : 0)}</button>; })}
              </p>
              <p className={styles.verdict} aria-live="polite">{done || free || n === 1 ? verdict("names", 3, n, least, who, town.sex[person], 1) : CAPTIONS[Math.min(step, CAPTIONS.length - 1)]}</p>
              <p className={styles.small} data-wait={!done && !free}>Tap a fact to say it less exactly, or tap anyone in the crowd.</p>
            </>
          ) : (
            <>
              <ol className={styles.rows}>
                {[...plans, together(plans)].map((l, i) => (
                  <li key={i} data-told={i <= step}>
                    <button type="button" aria-pressed={i === row} disabled={i > step && playing} onClick={() => move(i)} data-bad={i === 3 && crowds[3] < least}>
                      <b>{i < 3 ? AGENTS[i].name : "All three put together"}</b> <span>{line(town, person, l)}</span> <strong>{number(crowds[i])}</strong>
                    </button>
                  </li>
                ))}
              </ol>
              <p className={styles.verdict} aria-live="polite">{verdict(rule, row, n, least, who, town.sex[person], detail)}</p>
              <fieldset className={styles.least}><legend>Smallest crowd</legend>{CROWDS.map((c) => <label key={c}><input type="radio" name="least" checked={least === c} onChange={() => { setLeast(c); setPlaying(false); setStep(3); }} /><span>{c}</span></label>)}</fieldset>
            </>
          )}
          {!form && <div className={styles.keys} data-wait={!done && !free}>
            <button type="button" className={styles.go} onClick={next}>{NEXT[rule]}</button>
            {rule !== "budget" && <button type="button" onClick={ask}>Try my own facts</button>}
            <button type="button" onClick={other}>Another patient</button>
          </div>}
          {broken && <p className={styles.small}>Your browser can&apos;t draw the crowd, but the numbers here are the same.</p>}
        </div>
      </div>
    </section>
  );
}
