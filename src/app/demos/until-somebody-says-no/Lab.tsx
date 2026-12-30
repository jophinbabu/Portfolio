"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EXAMPLES, MOST, fix, fixAll, read, step, test, type Case, type Process, type Step } from "./lib/process.ts";
import { MANIFEST, script } from "./lib/script.ts";
import { SIGNS } from "./lib/signs.ts";
import type { Town } from "./lib/town.ts";
import { ending, explain, table, title } from "./lib/words.ts";
import styles from "./town.module.css";

const save = (name: string, text: string, type: string) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const Sign = ({ kind }: { kind: keyof typeof SIGNS }) => <svg viewBox="0 0 100 100" className={styles.sign} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SIGNS[kind] }} />;

/** `open` is the version without a company name. */
export default function Lab({ open = false }: { open?: boolean }) {
  const [p, setP] = useState<Process>(EXAMPLES[0]);
  const [past, setPast] = useState<Process[]>([]);
  const [chosen, setChosen] = useState("yes");
  const [play, setPlay] = useState(0);
  const [state, setState] = useState<{ say: string; day: number; over: boolean }>({ say: "", day: 0, over: true });
  const [paste, setPaste] = useState("");
  const [flat, setFlat] = useState(false);

  const result = useMemo(() => test(p), [p]);
  const now = result.runs.find((r) => r.c.id === chosen) ?? result.runs[0];
  const good = p.steps.length > 0 && result.stuck === 0;

  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), town = useRef<Town | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current, s = stage.current;
    if (!c || !s) return;
    let gone = false, off = () => {};
    import("./lib/town.ts").then(({ makeTown }) => {
      if (gone) return;
      let t: Town;
      try {
        t = makeTown(c, (marks) => marks.forEach((m) => { const el = s.querySelector<HTMLElement>(`[data-mark="${m.id}"]`); if (el) el.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`; }));
      } catch { setFlat(true); return; }
      town.current = t;
      const fit = new ResizeObserver(() => t.size(s.clientWidth, s.clientHeight)); fit.observe(s);
      const seen = new IntersectionObserver(([e]) => t.visible(e.isIntersecting)); seen.observe(s);
      off = () => { fit.disconnect(); seen.disconnect(); t.free(); town.current = null; };
      t.size(s.clientWidth, s.clientHeight);
      setReady(true);
    }).catch(() => setFlat(true));
    return () => { gone = true; off(); };
  }, []);

  // Draw the town again when the process changes.
  useEffect(() => { if (ready) { town.current?.stop(); town.current?.build(p, result.gaps.map((g) => g.gap)); } }, [p, result, ready]);

  const send = useCallback((c: Case, of: Process, runs = test(of).runs) => {
    const r = runs.find((x) => x.c.id === c.id) ?? runs[0], last = r.run.events[r.run.events.length - 1];
    setChosen(r.c.id);
    if (!town.current) { setState({ say: last.say, day: r.run.day, over: true }); return; }
    setState({ say: r.run.events[0].say, day: 0, over: false });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    town.current.play(r.run.events, (n) => setState((s) => ({ ...s, say: r.run.events[n].say })), (day) => setState((s) => (s.day === day ? s : { ...s, day })), () => setState({ say: last.say, day: r.run.day, over: true }), still);
  }, []);

  // One ride when the page opens, and one after each "Send".
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => send(now.c, p, result.runs), play ? 60 : 700);
    return () => clearTimeout(id);
    // Only a new ride starts this, not every change of the process.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, ready]);

  const go = (id: string) => { setChosen(id); setState({ say: "", day: 0, over: false }); setPlay((n) => n + 1); };
  const change = (next: Process) => { setPast((h) => [...h.slice(-30), p]); setP(next); setState({ say: "", day: 0, over: true }); };
  const edit = (i: number, more: Partial<Step>) => change({ ...p, steps: p.steps.map((s, k) => (k === i ? { ...s, ...more } : s)) });
  const watch = (id: string) => { go(id); stage.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const repair = (next: Process, id = chosen) => { change(next); go(id); };
  const load = (next: Process) => { change(next); go("yes"); };

  const drag = useRef<number | null>(null);
  const over = state.over && now.run.end === "stuck" && state.say ? explain(p, now.run.gap!) : null;
  const total = result.runs.length;

  return (
    <>
      <section className={styles.top} aria-labelledby="title">
        <div className={styles.head}>
          <h1 id="title">It works until somebody says no</h1>
          <p>Here is a process map as a real map. Every house is a person, and a rider carries one request from house to house. Watch where it gets stuck.</p>
        </div>
        {!flat && (
          <div className={styles.stage} ref={stage}
            onPointerDown={(e) => { drag.current = e.clientX; }} onPointerMove={(e) => { if (drag.current !== null) { town.current?.pan(e.clientX - drag.current); drag.current = e.clientX; } }} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
            <canvas ref={canvas} aria-hidden="true" />
            <div className={styles.marks} aria-hidden="true" data-ready={ready} data-many={p.steps.length > 6}>
              <div data-mark="start"><span>{p.start.trim() || "Who asks"}</span></div>
              {p.steps.map((s, i) => <div key={i} data-mark={`step${i}`} data-empty={!s.who.trim()}><span>{s.who.trim() || "Nobody"}</span></div>)}
              <div data-mark="end"><span>Finished</span></div>
              <div data-mark="rider" className={styles.bubble} data-on={Boolean(state.say)} data-stuck={Boolean(over)}><span>{state.say}</span></div>
            </div>
          </div>
        )}
        <div className={styles.bar}>
          <label><span>What happens</span>
            <select value={now.c.id} onChange={(e) => go(e.target.value)}>
              {result.runs.map(({ c }) => <option key={c.id} value={c.id}>{title(p, c)}</option>)}
            </select>
          </label>
          <button type="button" className={styles.main} onClick={() => go(now.c.id)}>Send the request</button>
          <p className={styles.day}>Day <b>{state.day}</b></p>
          <p className={styles.line} role="status">{state.over && state.say ? (over ? <><b>Stuck.</b> {state.say}</> : `${title(p, now.c)}: ${ending(p, now.run)}.`) : ""}</p>
          {over && <button type="button" className={styles.fix} onClick={() => repair(fix(p, now.run.gap!))}>{over.fix}</button>}
        </div>
      </section>

      <section className={styles.results} aria-labelledby="resultTitle">
        <div className={styles.count}>
          <h2 id="resultTitle">{!p.steps.length ? "Add a step to begin" : good ? `All ${total} requests reach an end` : total === 1 ? "The request gets stuck" : `${result.stuck} of ${total} requests get stuck`}</h2>
          <p>{good ? "Somebody says no, somebody is away, somebody sends it back again: every request ends with an answer. The script further down is now ready." : "I sent a request through every way this process can go. These are the places where it stops. When you close one gap, the ones behind it can show up."}</p>
          <div className={styles.tools}>
            {!good && p.steps.length > 0 && <button type="button" onClick={() => repair(fixAll(p), "yes")}>Close all gaps</button>}
            {past.length > 0 && <button type="button" onClick={() => { setP(past[past.length - 1]); setPast(past.slice(0, -1)); setState({ say: "", day: 0, over: true }); }}>Undo</button>}
          </div>
        </div>
        {result.gaps.length > 0 && (
          <ul className={styles.gaps}>
            {result.gaps.map(({ gap, stops }) => {
              const t = explain(p, gap);
              return (
                <li key={`${gap.kind}-${gap.step}`}>
                  <Sign kind={gap.kind} />
                  <div>
                    <h3>{t.what}</h3>
                    <p>{t.why} {stops.length > 1 && `This stops ${stops.length} of ${total} requests.`}</p>
                    <div className={styles.tools}>
                      <button type="button" className={styles.fix} onClick={() => repair(fix(p, gap), stops[0].id)}>{t.fix}</button>
                      <button type="button" onClick={() => watch(stops[0].id)}>Watch it</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {p.steps.length > 0 && (
          <details className={styles.all}>
            <summary>All {total} requests, one by one</summary>
            <ol>{result.runs.map(({ c, run }) => <li key={c.id} data-stuck={run.end === "stuck"}><button type="button" onClick={() => watch(c.id)}>{title(p, c)}</button><span>{ending(p, run)}</span></li>)}</ol>
          </details>
        )}
      </section>

      <section className={styles.own} aria-labelledby="ownTitle">
        <h2 id="ownTitle">Try it with your own process</h2>
        <p className={styles.lead}>Change the steps here, or start from another example. Nothing leaves this page.</p>
        <div className={styles.tools}>
          {EXAMPLES.map((x) => <button type="button" key={x.name} aria-pressed={p.name === x.name} onClick={() => load(x)}>{x.name}</button>)}
          <button type="button" aria-pressed={false} onClick={() => load({ name: "My process", start: "", steps: [step("", "")] })}>Start empty</button>
        </div>
        <div className={styles.names}>
          <label>Name of the process<input value={p.name} maxLength={60} onChange={(e) => change({ ...p, name: e.target.value })} /></label>
          <label>Who asks<input value={p.start} maxLength={40} onChange={(e) => change({ ...p, start: e.target.value })} /></label>
        </div>
        <ol className={styles.steps}>
          {p.steps.map((s, i) => (
            <li key={i}>
              <fieldset>
                <legend>Step {i + 1}</legend>
                <div className={styles.who}>
                  <label>Who<input value={s.who} maxLength={40} placeholder="Nobody yet" onChange={(e) => edit(i, { who: e.target.value })} /></label>
                  <label>What they do<input value={s.what} maxLength={80} onChange={(e) => edit(i, { what: e.target.value })} /></label>
                  <label>Kind<select value={s.check ? "check" : "task"} onChange={(e) => edit(i, { check: e.target.value === "check" })}><option value="check">Says yes or no</option><option value="task">Does a task</option></select></label>
                </div>
                <div className={styles.rules}>
                  <label>{s.check ? "After a no" : "If it cannot be done"}
                    <select value={s.no} onChange={(e) => edit(i, { no: e.target.value as Step["no"] })}>
                      <option value="none">Nothing is planned</option>
                      <option value="stop">Tell {p.start.trim() || "who asked"} and stop</option>
                      <option value="start">Back to {p.start.trim() || "who asked"}</option>
                      {i > 0 && <option value="prev">Back to step {i}</option>}
                    </select>
                  </label>
                  {(s.no === "start" || s.no === "prev") && <label>How often<select value={s.rounds} onChange={(e) => edit(i, { rounds: Number(e.target.value) })}><option value={0}>No limit</option>{[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n === 1 ? "Once" : `${n} times`}</option>)}</select></label>}
                  <label>Without an answer<select value={s.days} onChange={(e) => edit(i, { days: Number(e.target.value) })}><option value={0}>Nobody notices</option>{[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n === 1 ? "After 1 working day" : `After ${n} working days`}</option>)}</select></label>
                  <label>Then it goes to<input value={s.backup} maxLength={40} placeholder="No deputy" onChange={(e) => edit(i, { backup: e.target.value })} /></label>
                </div>
                <div className={styles.move}>
                  {i > 0 && <button type="button" onClick={() => change({ ...p, steps: p.steps.map((x, k) => (k === i ? p.steps[i - 1] : k === i - 1 ? s : x)) })}>Move up</button>}
                  <button type="button" onClick={() => change({ ...p, steps: p.steps.filter((_, k) => k !== i) })}>Remove</button>
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
        <div className={styles.tools}>{p.steps.length < MOST ? <button type="button" onClick={() => change({ ...p, steps: [...p.steps, step("", "")] })}>Add a step</button> : <p>Eight steps are the most this town can hold.</p>}</div>
        <details className={styles.paste}>
          <summary>Paste a list from a document or a sheet</summary>
          <label htmlFor="paste">One step on each line: who, a colon, then what they do</label>
          <textarea id="paste" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Line manager: approves the request\nFinance: checks the budget"} />
          <button type="button" disabled={!read(paste).length} onClick={() => load({ ...p, name: "My process", steps: read(paste) })}>Build the town from this list</button>
        </details>
      </section>

      <section className={styles.take} aria-labelledby="takeTitle">
        <div>
          <h2 id="takeTitle">Then take the script with you</h2>
          <p className={styles.lead}>When nothing gets stuck anymore, you get this process as Google Apps Script. It runs in a Google Sheet, sends the emails and keeps a log.</p>
          <div className={styles.tools}>
            <button type="button" className={styles.main} disabled={!good} onClick={() => save("Code.gs", script(p, open ? "/play/until-somebody-says-no" : undefined), "text/plain")}>Download Code.gs</button>
            <button type="button" disabled={!good} onClick={() => save("appsscript.json", MANIFEST, "application/json")}>Download appsscript.json</button>
            <button type="button" disabled={!p.steps.length} onClick={() => save("test-cases.csv", table(p, result.runs), "text/csv")}>Download the {total} test cases</button>
          </div>
          {!good && <p className={styles.wait}>{p.steps.length ? `The script is waiting until ${result.gaps.length === 1 ? "the last gap is" : `these ${result.gaps.length} gaps are`} closed. A script would only make a broken process faster.` : "Add a step first."}</p>}
        </div>
        <ul className={styles.care}>
          <li><b>Opening an email link never decides.</b> Mail scanners open links too. Only the button on the page counts.</li>
          <li><b>Two clicks count once.</b> The script locks, reads the row again, saves, and only then lets the next one in.</li>
          <li><b>Every no needs a reason,</b> and the person who asked gets to read it.</li>
          <li><b>Friday and Saturday do not count</b> as working days. You can change that in one line.</li>
          <li><b>If an email cannot be sent,</b> it stays in the list and goes out the next morning.</li>
          <li><b>Text from a form cannot run</b> as a formula in the sheet or as code on the page.</li>
        </ul>
      </section>
    </>
  );
}
