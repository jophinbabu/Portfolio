"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Clocks from "./Clocks";
import Trial from "./Trial";
import { loadEngine, type Engine, type State } from "./lib/engine";
import { Scene, type Spot } from "./lib/scene";
import { cause, EVENINGS, GOODS, LENGTH, METHODS, oneIn, time, USUAL, type Method } from "./lib/store";
import styles from "./shelf.module.css";

const SPEED = 7, SLOW = 3; // minutes of the evening in one second, and while someone looks
const WAYS: { id: Method; name: string; about: string }[] = [
  { id: "store", name: "Count sales", about: "Silence is measured in sales of the whole store" },
  { id: "minutes", name: "Count minutes", about: "Silence is measured with the forecast for each hour" },
  { id: "me", name: "Let me try", about: "Tap the crate that you think went quiet" },
];
const FIRST = 801; // an evening in which the best seller breaks early
type Line = { key: string; at: string; text: string; tone: "look" | "found" | "fine" };
type Result = { name: string; lost: number; you?: boolean };

/** A short soft note for every sale. Each item has its own note, so you can also hear one go missing. */
class Sound {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  constructor() { this.out.gain.value = 0.16; this.out.connect(this.ctx.destination); }
  play(item: number) {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(), pan = this.ctx.createStereoPanner(), step = [0, 2, 4, 7, 9][item % 5] + 12 * (Math.floor(item / 5) % 3);
    o.type = "triangle"; o.frequency.value = 220 * 2 ** (step / 12); pan.pan.value = GOODS[item].rack % 2 ? 0.5 : -0.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g).connect(pan).connect(this.out); o.start(t); o.stop(t + 0.34);
  }
  close() { void this.ctx.close(); }
}

export default function QuietShelf() {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [trouble, setTrouble] = useState("");
  const [noScene, setNoScene] = useState(false);
  const [kind, setKind] = useState(0);
  const [way, setWay] = useState<Method>("store");
  const [seed, setSeed] = useState(FIRST);
  const [state, setState] = useState<State | null>(null);
  const [playing, setPlaying] = useState(false);
  const [log, setLog] = useState<Line[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const [news, setNews] = useState<{ item: number; found: boolean; text: string } | null>(null);
  const hush = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), noise = useRef<Sound | null>(null);
  const run = useRef({ minute: 0, frame: 0, last: 0, shown: 0, looks: 0, item: -1, busy: false, seed: FIRST, kind: 0, way: "store" as Method });
  const calm = useRef(false);

  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = canvas.current!;
    const open = () => {
      try {
        const s = new Scene(el);
        s.calm = calm.current; s.onPlace = setSpots; scene.current = s; s.wake(); setNoScene(false);
      } catch { setNoScene(true); }
    };
    // If the graphics chip gives up, the numbers go on and the store comes back as soon as it can.
    const lost = (e: Event) => { e.preventDefault(); scene.current?.stop(); scene.current = null; setNoScene(true); };
    el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", open);
    queueMicrotask(open);
    const watch = new ResizeObserver(() => scene.current?.resize());
    watch.observe(el);
    return () => { watch.disconnect(); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", open); scene.current?.stop(); scene.current = null; noise.current?.close(); clearTimeout(hush.current); };
  }, []);

  const step = useCallback((e: Engine, now: number) => {
    const r = run.current, s = e.run(r.minute);
    for (let i = 0; i < s.sales.length; i += 2) if (!s.sales[i + 1]) { scene.current?.sold(s.sales[i] as number); noise.current?.play(s.sales[i] as number); }
    if (s.sales.length) scene.current?.wake();
    scene.current?.doubt(r.way === "me" ? null : s.doubt);
    scene.current?.look(s.looking ? s.looking.item : -1);
    const lines: Line[] = [];
    if (s.looks.length / 3 > r.looks) {
      const [item, till, broken] = s.looks.slice(-3) as [number, number, boolean], name = GOODS[item].name;
      r.looks = s.looks.length / 3; r.item = -1;
      setNews({ item, found: broken, text: broken ? `Full, but nobody could buy it. ${cause(r.seed, item)}` : "Nothing wrong. It is only slow tonight." });
      clearTimeout(hush.current); hush.current = window.setTimeout(() => setNews(null), 4200);
      lines.push(broken ? { key: `f${till}`, at: time(till), tone: "found", text: `${name}: the crate was full, but nobody could buy it. ${cause(r.seed, item)}` } : { key: `n${till}`, at: time(till), tone: "fine", text: `${name} is fine. It is only slow tonight.` });
    }
    if (s.looking && s.looking.item !== r.item) {
      const i = s.looking.item; r.item = i;
      if (r.way !== "me") lines.push({ key: `l${s.looking.from}`, at: time(s.looking.from), tone: "look", text: `Someone goes to look at ${GOODS[i].name}. It is usually 1 in ${oneIn(i)} sales.` });
    }
    if (lines.length) setLog((l) => [...lines.reverse(), ...l].slice(0, 4));
    if (now - r.shown > 180 || r.minute >= LENGTH) { r.shown = now; setState(s); }
    return s;
  }, []);

  const begin = useCallback((e: Engine, next: Partial<{ kind: number; way: Method; seed: number }>, go = true) => {
    const r = run.current;
    Object.assign(r, next, { minute: 0, looks: 0, item: -1, shown: 0, busy: false });
    e.start(r.seed, r.kind, METHODS[r.way], USUAL);
    scene.current?.clear(); clearTimeout(hush.current); setNews(null); setLog([]); setResults(null); setChosen(null); setKind(r.kind); setWay(r.way); setSeed(r.seed); setState(e.run(0)); setPlaying(go);
  }, []);

  useEffect(() => {
    let live = true;
    loadEngine().then((e) => { if (live) { setEngine(e); begin(e, {}, !calm.current); } }).catch(() => { if (live) setTrouble("The engine could not load. Please refresh the page."); });
    return () => { live = false; };
  }, [begin]);

  useEffect(() => {
    if (!playing || !engine) return;
    const r = run.current;
    r.last = performance.now();
    const tick = (now: number) => {
      r.minute = Math.min(LENGTH, r.minute + Math.min(0.1, (now - r.last) / 1000) * (r.busy ? SLOW : SPEED)); r.last = now;
      const s = step(engine, now);
      r.busy = !!s.looking;
      if (r.minute < LENGTH) { r.frame = requestAnimationFrame(tick); return; }
      const other = (m: Method) => engine.play(r.seed, r.kind, METHODS[m], USUAL)[0];
      setPlaying(false); scene.current?.look(-1); scene.current?.doubt(null);
      setResults([
        { name: r.way === "me" ? "You" : WAYS.find((w) => w.id === r.way)!.name, lost: s.lost, you: true },
        ...WAYS.filter((w) => w.id !== r.way && w.id !== "me").map((w) => ({ name: w.name, lost: other(w.id) })),
        { name: "Nobody looks", lost: other("nobody") },
      ]);
    };
    r.frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(r.frame);
  }, [playing, engine, step]);

  const press = (item: number) => {
    if (way === "me" && engine && state && state.now < LENGTH) { if (engine.pick(item)) { scene.current?.look(item); setPlaying(true); } }
    else setChosen(item);
  };
  const toggleSound = () => { if (sound) { noise.current?.close(); noise.current = null; } else noise.current = new Sound(); setSound(!sound); };

  const looks = state ? state.looks.length / 3 : 0, found = state ? state.looks.filter((_, i) => i % 3 === 2 && state.looks[i]).length : 0;
  const quiet = state && way !== "me" ? state.doubt.map((d, i) => [i, d] as const).filter(([, d]) => d >= 0.05).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
  const worst = quiet.length && quiet[0][1] >= 0.5 ? quiet[0] : null, tag = news ?? (worst && !results ? { item: worst[0], found: false, text: `${Math.round(worst[1] * 100)}% sure that something is wrong` } : null), place = tag && spots[tag.item];
  const middle = spots.reduce((n, s) => n + s.x, 0) / Math.max(1, spots.length);
  const over = !!results, most = results ? Math.max(...results.map((r) => r.lost), 1) : 1;

  return (
    <>
      <section className={styles.stage} aria-label="The dark store">
        <div className={styles.view} data-off={noScene} data-me={way === "me"}>
          <canvas ref={canvas} hidden={noScene} aria-hidden="true" />
          <div className={styles.crates} data-busy={!!state?.looking}>
            {spots.map((s, i) => (
              <button type="button" key={GOODS[i].name} style={{ left: s.x, top: s.y, width: s.w, height: s.h }} data-chosen={chosen === i} onClick={() => press(i)} aria-label={way === "me" ? `Look at ${GOODS[i].name}` : `About ${GOODS[i].name}`} />
            ))}
          </div>
          {tag && place && (
            <p className={styles.tag} data-found={tag.found} data-right={place.x > middle} data-below={place.y < 130} style={{ left: place.x + place.w / 2, top: place.y < 130 ? place.y + place.h : place.y }}><b>{GOODS[tag.item].name}</b>{tag.text}</p>
          )}
          <div className={styles.clock}>
            <p className={styles.time}>{time(state?.now ?? 0)}</p>
            <p>{EVENINGS[kind]}</p>
          </div>
          {(trouble || (!engine && !trouble)) && <p className={styles.wait}>{trouble || "Opening the store"}</p>}
          {noScene && <p className={styles.wait}>Your browser cannot show the 3D store. The numbers below still work.</p>}
        </div>

        <div className={styles.desk}>
          <div className={styles.pick} role="group" aria-label="The evening">
            <h2>Evening</h2>
            <div>{EVENINGS.map((n, i) => <button type="button" key={n} aria-pressed={kind === i} disabled={!engine} onClick={() => begin(engine!, { kind: i })}>{n}</button>)}</div>
          </div>
          <div className={styles.pick} role="group" aria-label="How to find the quiet crate">
            <h2>Who finds it</h2>
            <div>{WAYS.map((w) => <button type="button" key={w.id} aria-pressed={way === w.id} disabled={!engine} title={w.about} onClick={() => begin(engine!, { way: w.id })}>{w.name}</button>)}</div>
          </div>
          <div className={styles.keys}>
            <button type="button" className={styles.primary} disabled={!engine} onClick={() => (over ? begin(engine!, { seed: seed + 1 }) : setPlaying(!playing))}>{over ? "Next evening" : playing ? "Pause" : "Play"}</button>
            <button type="button" className={styles.plain} aria-pressed={sound} onClick={toggleSound}>{sound ? "Sound off" : "Sound on"}</button>
          </div>
        </div>

        <div className={styles.report}>
          <dl className={styles.counts}>
            <div data-big="true"><dt>Orders lost</dt><dd>{state?.lost ?? 0}</dd></div>
            <div><dt>Problems found</dt><dd>{found}</dd></div>
            <div><dt>Needless looks</dt><dd>{looks - found}</dd></div>
          </dl>

          <div className={styles.quiet} aria-live="off">
            {results ? (
              <>
                <h2>Midnight. Orders lost on this evening</h2>
                <ul className={styles.results}>
                  {results.map((r) => <li key={r.name} data-you={r.you}><span>{r.name}</span><i style={{ width: `${(100 * r.lost) / most}%` }} /><b>{r.lost}</b></li>)}
                </ul>
              </>
            ) : way === "me" ? (
              <>
                <h2>Find the crate that stopped selling</h2>
                <p>Every flash is one sale. Sometimes a bug hides an item in the app, and its crate stays dark while the others keep going. Tap a crate to send someone. Each look takes ten minutes.</p>
              </>
            ) : (
              <>
                <h2>Quietest right now</h2>
                {chosen !== null && state && (
                  <p className={styles.chosen}><b>{GOODS[chosen].name}</b> is usually 1 in {oneIn(chosen)} sales. The silence so far is worth {state.silence[chosen].toFixed(1)} sales, so the doubt is {Math.round(state.doubt[chosen] * 100)}%.</p>
                )}
                {quiet.length ? (
                  <ul className={styles.list}>
                    {quiet.map(([i, d]) => <li key={i}><span>{GOODS[i].name}</span><i><u style={{ width: `${d * 100}%` }} /></i><b>{Math.round(d * 100)}%</b></li>)}
                  </ul>
                ) : <p>Nothing is strange. Someone goes to look when the doubt reaches 80%.</p>}
              </>
            )}
          </div>

          <div className={styles.log}>
            <h2>What happened</h2>
            {log.length ? <ul>{log.map((l) => <li key={l.key} data-tone={l.tone}><time>{l.at}</time>{l.text}</li>)}</ul> : <p>Nobody has looked yet.</p>}
          </div>
        </div>
      </section>

      <Clocks engine={engine} />
      <Trial engine={engine} />
    </>
  );
}
