"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Beetle from "./Beetle";
import FundApp from "./FundApp";
import Matrix from "./Matrix";
import { BUGS } from "./lib/bugs.ts";
import { clock, type Bug, type BugId } from "./lib/fund.ts";
import { act, target } from "./lib/robot.ts";
import { code, MISSING, SCRIPTS } from "./lib/scripts.ts";
import styles from "./bug.module.css";

export const MORNING = clock("2027-01-13T10:30");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function PlantABug() {
  const [bug, setBug] = useState<Bug>(null);
  const [app, setApp] = useState(0);
  const [now, setNow] = useState(MORNING);
  const [at, setAt] = useState<{ script: number; step: number } | null>(null);
  const [results, setResults] = useState<Record<number, string | null>>({});
  const [found, setFound] = useState<Partial<Record<BugId, number>>>({});
  const [open, setOpen] = useState(1);
  const [extra, setExtra] = useState(false);
  const [hand, setHand] = useState<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const verdict = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const fast = useRef(false);
  useEffect(() => () => { run.current++; }, []);

  const scripts = extra ? [...SCRIPTS, MISSING] : SCRIPTS;
  const running = at !== null;
  const done = !running && Object.keys(results).length > 0;
  const failed = scripts.filter((s) => results[s.id]);
  const n = BUGS.findIndex((b) => b.id === bug);
  const free = done && bug !== null && failed.length === 0;

  const start = async (b: Bug, list: typeof scripts) => {
    const mine = ++run.current;
    fast.current = false;
    if (window.innerWidth <= 800) verdict.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setBug(b);
    setResults({});
    const broken: typeof scripts = [];
    const open = (id: number) => flushSync(() => { setApp((k) => k + 1); setNow(MORNING); setOpen(id); });
    const page = () => ({ root: root.current!, setClock: (iso: string) => flushSync(() => setNow(clock(iso))) });
    for (const s of list) {
      open(s.id);
      let wrong: string | null = null;
      for (let i = 0; i < s.steps.length && !wrong; i++) {
        if (run.current !== mine) return;
        setAt({ script: s.id, step: i });
        const box = root.current!.getBoundingClientRect();
        const spot = target(page(), s.steps[i])?.getBoundingClientRect();
        if (spot) setHand({ x: spot.left - box.left + Math.min(spot.width * 0.7, 190), y: spot.top - box.top + spot.height * 0.6 });
        if (!fast.current) await sleep(230);
        if (run.current !== mine) return;
        wrong = act(page(), s.steps[i]);
        await sleep(fast.current ? 0 : wrong ? 700 : 90);
      }
      if (run.current !== mine) return;
      if (wrong) broken.push(s);
      setResults((r) => ({ ...r, [s.id]: wrong }));
    }
    // Leave the app the way it looked when the first test failed.
    if (broken.length) {
      open(broken[0].id);
      broken[0].steps.some((step) => { const wrong = act(page(), step); flushSync(() => {}); return wrong !== null; });
    }
    setAt(null);
    setHand(null);
    if (b) setFound((f) => ({ ...f, [b]: broken[0]?.id ?? 0 }));
  };

  const say = running ? `Test ${scripts.findIndex((s) => s.id === at.script) + 1} of ${scripts.length}: ${scripts.find((s) => s.id === at.script)!.name}`
    : !done ? "Pick a bug from the tray. The robot starts looking at once."
      : bug === null ? `No bug inside, and all ${scripts.length} tests pass. No false alarms.`
        : free ? `All ${scripts.length} tests pass, but the bug is still in there. No test ever tries exactly AED 1,000.`
          : `Caught by test${failed.length > 1 ? "s" : ""} ${failed.map((s) => s.id).join(" and ")}. ${results[failed[0].id]}.`;

  return (
    <div data-clarity-mask="true">
      <div className={styles.bench}>
        <section className={styles.tray} aria-labelledby="tray">
          <h2 id="tray">The tray</h2>
          <ul>
            {BUGS.map((b, i) => {
              const by = found[b.id];
              return (
                <li key={b.id}>
                  <button type="button" aria-pressed={bug === b.id} data-found={by === undefined ? "" : by ? "caught" : "free"} onClick={() => start(b.id, scripts)}>
                    <span className={styles.pinned}><Beetle n={i} />{by ? <i aria-hidden /> : null}</span>
                    <span>{b.name}<small>{by === undefined ? "" : by ? `Caught by test ${by}` : "Got away"}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className={styles.secondary} onClick={() => start(null, scripts)}>Test it without a bug</button>
        </section>

        <section className={styles.middle} aria-labelledby="undertest">
          <h2 id="undertest">The app</h2>
          <div className={styles.glass} ref={root}>
            <FundApp key={app} bug={bug} now={now} />
            {bug && !free && (running || done) && <Beetle n={n} className={styles.sitting} />}
            {free && <Beetle n={n} className={styles.crawling} />}
            {hand && <svg className={styles.hand} viewBox="0 0 24 28" style={{ transform: `translate(${hand.x}px, ${hand.y}px)` }} aria-hidden><path d="M2 1v21l5.5-5 3.6 8.4 3.8-1.7-3.6-8.1H19Z" fill="#25140a" stroke="#fff" strokeWidth="1.6" /></svg>}
          </div>
          {bug && <div className={styles.diff}><h3>The line you changed</h3><p><del>{BUGS[n].was}</del><ins>{BUGS[n].now}</ins></p></div>}
        </section>

        <section className={styles.tests} aria-labelledby="tests">
          <h2 id="tests">The robot&apos;s tests</h2>
          <div ref={verdict} className={styles.verdict} data-state={running ? "run" : free ? "free" : done && bug ? "caught" : ""}>
            <p role="status">{say}</p>
            {running && <button type="button" className={styles.secondary} onClick={() => { fast.current = true; }}>Skip to the result</button>}
            {free && !extra && <button type="button" className={styles.primary} onClick={() => { setExtra(true); start(bug, [...SCRIPTS, MISSING]); }}>Write the missing test</button>}
          </div>
          <ol>
            {scripts.map((s) => {
              const state = at?.script === s.id ? "now" : !(s.id in results) ? "" : results[s.id] ? "fail" : "pass";
              return (
                <li key={s.id} data-state={state}>
                  <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? 0 : s.id)}>
                    <i aria-hidden>{state === "pass" ? "✓" : state === "fail" ? "✕" : s.id}</i>{s.name}
                    <span className={styles.hidden}>{state === "pass" ? ", passed" : state === "fail" ? ", failed" : ""}</span>
                  </button>
                  {open === s.id && <pre tabIndex={0}>{s.steps.map((step, i) => <code key={i} data-now={at?.script === s.id && at.step === i}>{code(step)}</code>)}</pre>}
                  {open === s.id && results[s.id] && <p className={styles.wrong}>{results[s.id]}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      <Matrix scripts={scripts} />
    </div>
  );
}
