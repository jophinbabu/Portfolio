"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { END, NOW, canBeLate, clock, makeEvening } from "./lib/evening.ts";
import { CLOSED_FOR, STANDS, outcome, plans, reasons } from "./lib/plan.ts";
import type { Case, Flight, Move, Outcome } from "./lib/plan.ts";
import type { Apron, Look } from "./lib/scene.ts";
import styles from "./stand.module.css";

const FIRST = { seed: 1260, late: 868, by: 70, at: 144 };
const SPEED = 7, CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (tell: () => void) => { const m = matchMedia(CALM); m.addEventListener("change", tell); return () => m.removeEventListener("change", tell); };
const pc = (m: number) => `${((Math.min(END, Math.max(0, m)) / END) * 100).toFixed(2)}%`;
const hours = (o: Outcome) => { const h = Math.round(o.lost / 60); return !o.lost ? "None" : h < 1 ? "Under 1 hour" : `${h.toLocaleString("en-US")} ${h === 1 ? "hour" : "hours"}`; };
const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} or ${a.at(-1)}`);

type Done = { flights: Flight[]; moves: Move[] };

export default function Stand() {
  const hero = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null), scrub = useRef<HTMLInputElement>(null), says = useRef<HTMLSpanElement>(null), hand = useRef<HTMLElement>(null);
  const apron = useRef<Apron | null>(null), time = useRef(FIRST.at);
  const [view, setView] = useState<"loading" | "3d" | "flat">("loading");
  const [seed, setSeed] = useState(FIRST.seed), [flights, setFlights] = useState(() => makeEvening(FIRST.seed));
  const [who, setWho] = useState(FIRST.late), [by, setBy] = useState(FIRST.by), [closed, setClosed] = useState<number[]>([]);
  const [pick, setPick] = useState(-1), [done, setDone] = useState<Done[]>([]), [playing, setPlaying] = useState(true);
  const calm = useSyncExternalStore(watchCalm, () => matchMedia(CALM).matches, () => false);

  const c: Case = useMemo(() => ({ flights, late: by ? { [who]: by } : {}, closed, now: NOW }), [flights, who, by, closed]);
  const nothing = useMemo(() => outcome(c), [c]), options = useMemo(() => (nothing.held ? plans(c) : []), [c, nothing]);
  const plan = options[pick], shown = plan?.out ?? nothing, moves = useMemo(() => plan?.moves ?? [], [plan]);
  const late = flights.find((f) => f.id === who)!, lateSlot = shown.slots.find((s) => s.id === who)!;
  const held = useMemo(() => shown.slots.filter((s) => s.wait).sort((a, b) => a.arr - b.arr), [shown]);
  const stuck = useMemo(() => nothing.slots.filter((s) => s.wait).sort((a, b) => a.arr - b.arr)[0], [nothing]);
  const why = useMemo(() => (stuck && stuck.arr >= NOW + 15 ? reasons(c, stuck.id) : []), [c, stuck]);
  const movedBefore = useMemo(() => new Set(done.flatMap((d) => d.moves.map((m) => m.id))), [done]);
  const look = useCallback((id: number): Look => (id === who && by ? "late" : held.some((s) => s.id === id) ? "held" : moves.some((m) => m.id === id) || movedBefore.has(id) ? "moved" : "plain"), [who, by, held, moves, movedBefore]);

  const goTo = useCallback((t: number) => {
    time.current = t;
    apron.current?.setTime(t);
    if (cursor.current) cursor.current.style.left = pc(t);
    if (scrub.current) scrub.current.value = String(Math.round(t));
    if (hand.current) hand.current.textContent = clock(t);
    const n = held.filter((s) => t >= s.arr && t < s.on).length;
    if (says.current) { says.current.textContent = n ? `${many(n, "plane")} waiting on the taxiway` : "No plane is waiting"; says.current.dataset.bad = String(n > 0); }
  }, [held]);
  useEffect(() => { goTo(time.current); }, [goTo]);

  // The evening plays by itself, unless the visitor asked for less motion.
  useEffect(() => {
    if (!playing || calm || view === "loading") return;
    let id = 0, last = 0, seen = true;
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); watch.observe(hero.current!);
    const tick = (now: number) => {
      const next = time.current + (last ? Math.min(0.05, (now - last) / 1000) : 0) * SPEED; last = now;
      if (seen) goTo(next > END - 20 ? NOW : next);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); watch.disconnect(); };
  }, [playing, calm, view, goTo]);

  useEffect(() => {
    let gone = false, watch: ResizeObserver | null = null;
    (async () => {
      const [{ Apron }] = await Promise.all([import("./lib/scene.ts"), document.fonts.load("800 40px 'Overpass Variable'").catch(() => null)]);
      if (gone || !canvas.current) return;
      const made = new Apron(canvas.current);
      const measure = () => {
        const box = hero.current?.getBoundingClientRect(), s = stage.current?.getBoundingClientRect();
        if (box && s) made.layout(Math.round(box.width), Math.round(box.height), { left: s.left - box.left, top: s.top - box.top, width: s.width, height: s.height });
      };
      apron.current = made; measure();
      watch = new ResizeObserver(measure); watch.observe(hero.current!); watch.observe(stage.current!);
      setView("3d");
    })().catch(() => { if (!gone) { apron.current = null; setView("flat"); } });
    return () => { gone = true; watch?.disconnect(); apron.current?.dispose(); apron.current = null; };
  }, []);
  // The planes only change with the evening. Where they park is part of the plan.
  useEffect(() => {
    if (view !== "3d") return;
    apron.current!.setFlights(makeEvening(seed));
    apron.current!.setTags(new Map([...tags.current!.children].map((el) => [Number((el as HTMLElement).dataset.id), el as HTMLElement])));
  }, [view, seed]);
  useEffect(() => {
    if (view !== "3d") return;
    apron.current!.show(shown.slots, Object.fromEntries(flights.map((f) => [f.id, look(f.id)])), moves, held.map((s) => s.stand), closed);
    apron.current!.setTime(time.current);
  }, [view, shown, flights, look, moves, held, closed, seed]);

  const choose = (i: number) => { setPick(i); goTo(Math.max(NOW, (stuck?.arr ?? NOW) - 12)); };
  const setLate = (id: number) => { setWho(id); if (!by) setBy(60); setPick(-1); };
  const approve = () => {
    if (!plan) return;
    const to = new Map(plan.moves.map((m) => [m.id, m.to]));
    setDone([...done, { flights, moves: plan.moves }]);
    setFlights(flights.map((f) => (to.has(f.id) ? { ...f, stand: to.get(f.id)! } : f)));
    setPick(-1);
  };
  const undo = () => { setFlights(done.at(-1)!.flights); setDone(done.slice(0, -1)); setPick(-1); };
  const another = () => {
    for (let s = seed + 1; ; s++) {
      const next = makeEvening(s);
      const bad = next.filter((f) => canBeLate(f) && f.arr < NOW).find((f) => { const e = { flights: next, late: { [f.id]: 60 }, closed: [], now: NOW }; return outcome(e).held > 1 && plans(e)[0]?.out.waiting === 0; });
      if (!bad) continue;
      setSeed(s); setFlights(next); setWho(bad.id); setBy(60); setClosed([]); setDone([]); setPick(-1); goTo(NOW + 5);
      return;
    }
  };
  const lastDone = done.at(-1);
  const title = plan ? (held.length ? `${many(held.length, "plane")} still ${held.length === 1 ? "waits" : "wait"}` : "Every plane has a stand") : nothing.held ? `${many(nothing.held, "plane")} ${nothing.held === 1 ? "has" : "have"} no stand` : lastDone ? "Approved. Every plane has a stand" : "Every plane has a stand";

  return (
    <>
      <section className={styles.hero} ref={hero} aria-labelledby="title">
        <canvas ref={canvas} className={styles.canvas} data-on={view === "3d"} aria-hidden="true" />
        <div className={styles.intro}>
          <h1 id="title">One late plane</h1>
          <p>It keeps its parking stand. The next plane lands and has nowhere to go, and then that one is late too. See the trouble before it lands, and choose who parks where.</p>
          <div className={styles.lateBox}>
            <label htmlFor="by">Flight {who} leaves <b>{by ? `${by} minutes late` : "on time"}</b></label>
            <input id="by" type="range" min={0} max={120} step={5} value={by} onChange={(e) => { setBy(Number(e.target.value)); setPick(-1); }} />
            <small>{by ? `Stand ${late.stand} is taken until ${clock(lateSlot.off)}, not ${clock(late.dep)}.` : `It leaves stand ${late.stand} at ${clock(late.dep)}, as planned.`}</small>
          </div>
        </div>
        <div className={styles.stage} ref={stage}>{view === "flat" && <p className={styles.flat}>This browser cannot draw the airport. The plan below works the same.</p>}</div>
        <div className={styles.tags} ref={tags} aria-hidden="true">
          {flights.map((f) => <span key={f.id} data-id={f.id} data-look={look(f.id)}>{f.id}</span>)}
        </div>
        <div className={styles.panel}>
          <h2 role="status">{title}</h2>
          {nothing.held > 0 ? (
            <>
              <fieldset>
                <legend>Time lost by all passengers together</legend>
                {[{ name: "Do nothing", out: nothing, moves: [] as Move[] }, ...options].map((o, i) => (
                  <label key={o.name} data-on={pick === i - 1} data-bad={i === 0}>
                    <input type="radio" name="plan" checked={pick === i - 1} onChange={() => choose(i - 1)} />
                    <span>{o.name}</span><b>{hours(o.out)}</b>
                    <i style={{ transform: `scaleX(${Math.max(0.006, o.out.lost / nothing.lost)})` }} />
                    <small>{i === 0 ? `${many(o.out.waiting, "minute")} of waiting on the taxiway` : [many(o.moves.length, "stand change"), o.out.waiting ? `${o.out.waiting} min waiting` : "nobody waits", ...(o.out.bused ? [`${o.out.bused} people by bus`] : [])].join(", ")}</small>
                  </label>
                ))}
              </fieldset>
              {!options.length && <p>No change helps here. The planes that could move are too close to landing, or no stand fits them.</p>}
              {plan && <ul className={styles.moves}>{plan.moves.map((m) => <li key={m.id}><b>{m.id}</b> goes to stand <b>{m.to}</b>, not {m.from}</li>)}</ul>}
              {options.length > 0 && (plan
                ? <button type="button" className={styles.main} onClick={approve}>Approve this plan</button>
                : <button type="button" className={styles.main} onClick={() => choose(0)}>Show the best plan</button>)}
            </>
          ) : lastDone ? (
            <>
              <p>What to tell the gate teams:</p>
              <ul className={styles.moves}>{lastDone.moves.map((m) => <li key={m.id}>Flight <b>{m.id}</b> parks on stand <b>{m.to}</b> at {clock(nothing.slots.find((x) => x.id === m.id)!.on)}. It was stand {m.from}.</li>)}</ul>
            </>
          ) : <p>Make flight {who} later with the slider, or click another plane in the plan below.</p>}
          {done.length > 0 && <button type="button" className={styles.quiet} onClick={undo}>Undo the last approval</button>}
        </div>
      </section>

      <section className={styles.board} aria-labelledby="board">
        <header>
          <h2 id="board">The evening, stand by stand</h2>
          <p>Click a plane to make it the late one. Click a stand to close it until {clock(NOW + CLOSED_FOR)}.</p>
          <button type="button" className={styles.quiet} onClick={another}>Another evening</button>
        </header>
        <div className={styles.play}>
          {!calm && <button type="button" className={styles.main} onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>}
          <b ref={hand} className={styles.clock}>{clock(FIRST.at)}</b>
          <input ref={scrub} id="time" type="range" min={NOW} max={END - 20} defaultValue={FIRST.at} aria-label="Time of the evening" onInput={(e) => { setPlaying(false); goTo(Number(e.currentTarget.value)); }} />
          <span ref={says} className={styles.says}>No plane is waiting</span>
        </div>
        <div className={styles.scroll} tabIndex={0} role="group" aria-label="Plan of all stands. It scrolls sideways on small screens.">
          <div className={styles.chart}>
            <div className={styles.hours} aria-hidden="true"><span /><div>{[0, 60, 120, 180, 240, 300].map((m) => <time key={m} style={{ left: pc(m) }}>{clock(m)}</time>)}</div></div>
            {STANDS.map((s) => {
              const shut = closed.includes(s.n);
              return (
                <div key={s.n} className={styles.row} data-closed={shut}>
                  <button type="button" aria-pressed={shut} aria-label={`Close stand ${s.n}`} onClick={() => { setClosed(shut ? closed.filter((n) => n !== s.n) : [...closed, s.n]); setPick(-1); }}>
                    <b>{s.n}</b><small>{shut ? "closed" : s.bus ? "by bus" : ["small", "wide", "all sizes"][s.max]}</small>
                  </button>
                  <div className={styles.lane}>
                    {shut && <i className={styles.shut} style={{ left: pc(NOW), width: pc(CLOSED_FOR) }} />}
                    {moves.filter((m) => m.from === s.n).map((m) => { const f = flights.find((x) => x.id === m.id)!; return <i key={m.id} className={styles.ghost} style={{ left: pc(f.arr), width: `calc(${pc(f.dep)} - ${pc(f.arr)})` }} />; })}
                    {shown.slots.filter((x) => x.stand === s.n && x.on < END).map((x) => {
                      const able = canBeLate(flights.find((y) => y.id === x.id)!), extra = x.push + (x.id === who ? by : 0);
                      const seen = Math.min(x.off, END) - Math.max(0, x.on), over = Math.max(0, Math.min(x.off, END) - (x.off - extra));
                      return (
                        <span key={x.id}>
                          {x.wait > 0 && <i className={styles.wait} style={{ left: pc(x.arr), width: `calc(${pc(x.on)} - ${pc(x.arr)})` }}>{x.wait > 19 && <b>{x.wait} min</b>}</i>}
                          <button type="button" disabled={!able} data-look={look(x.id)} aria-pressed={x.id === who}
                            style={{ left: pc(x.on), width: `calc(${pc(x.off)} - ${pc(x.on)})`, "--extra": `${((over / seen) * 100).toFixed(1)}%` } as CSSProperties}
                            aria-label={`Flight ${x.id}, stand ${s.n}, ${clock(x.on)} to ${clock(x.off)}${x.wait ? `, waits ${x.wait} minutes` : ""}${able ? ". Make it the late one." : ""}`} onClick={() => setLate(x.id)}>{x.id}</button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div className={styles.over} aria-hidden="true"><div ref={cursor} className={styles.cursor} /></div>
          </div>
        </div>
        {why.length > 0 && stuck && (
          <div className={styles.why}>
            <h3>Where could flight {stuck.id} go, if nothing else moves?</h3>
            <ul>{why.map((r) => (
              <li key={r.stand} data-ok={r.ok}><b>{r.stand}</b><span>{r.kind === "small" ? "Too small for this plane" : r.kind === "closed" ? "Closed" : r.kind === "taken" ? `Flight ${r.by} is there until ${clock(r.at!)}` : r.kind === "next" ? `Flight ${r.by} needs it at ${clock(r.at!)}` : r.kind === "bus" ? "Free, but people need a bus" : "Free"}</span></li>
            ))}</ul>
            <p>{why.some((r) => r.ok) ? `It could go to stand ${list(why.filter((r) => r.ok).map((r) => String(r.stand)))}. The plans above also check every plane after it.` : "No single stand works. That is why a good plan has to move more than one plane."}</p>
          </div>
        )}
      </section>
    </>
  );
}
