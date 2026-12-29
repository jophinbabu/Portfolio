"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { BAKE, DAY, FLIGHTS, ROWS, TESTS, TEST_SECONDS, WAYS, letsItOut, makeDay, play } from "./lib/day.ts";
import type { Day, Run, Way } from "./lib/day.ts";
import { span } from "./lib/cover.ts";
import styles from "./gate.module.css";

const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const PAINT = { cabin: "#00512b", idle: "#0a6e40", glass: "#36a06c", old: "#6fcb99", fresh: "#ffffff", bad: "#000000", ring: "#ffe45c" };
const NAMES: Record<Way, string> = { average: "Look at the average", flights: "Look at every flight", first: "Test every flight first" };
const FIRST_DAY = 1707;

/** One picture: people up to `upTo` have tried to check in, and `tested` cabins have had their test check-ins. */
type Frame = { upTo: number; clock: number; tested: number; ring: boolean };
type Grid = { cols: number; u: number; stepX: number; stepY: number; ratio: number };

const pct = (good: number, all: number) => `${((100 * good) / Math.max(1, all)).toFixed(1)}%`;
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

function fit(width: number, target: number, ratio: number): Grid {
  let best: Grid = { cols: 5, u: 1, stepX: 35, stepY: 11, ratio };
  for (let cols = 4; cols <= 13; cols++) {
    const wide = (width * ratio) / (cols * (ROWS + 10.4)), high = (target * ratio) / (Math.ceil(FLIGHTS / cols) * 10.8);
    const u = Math.max(1, Math.floor(Math.min(wide, high)));
    if (u > best.u || (u === best.u && cols * u * (ROWS + 10.4) <= width * ratio)) best = { cols, u, stepX: (width * ratio) / cols, stepY: Math.round(u * 10.8), ratio };
  }
  return best;
}

export default function Stage() {
  const [seed, setSeed] = useState(FIRST_DAY);
  const [share, setShare] = useState(5);
  const [way, setWay] = useState<Way>("average");
  const day = useMemo(() => makeDay(seed), [seed]);
  const runs = useMemo(() => Object.fromEntries(WAYS.map((w) => [w, play(day, w, share / 100)])) as Record<Way, Run>, [day, share]);
  const run = runs[way];

  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const grid = useRef<Grid | null>(null), drawn = useRef<Frame | null>(null), film = useRef(0);
  const [frame, setFrame] = useState<Frame>({ upTo: day.at.length, clock: DAY, tested: 0, ring: true });
  const [size, setSize] = useState<Grid | null>(null);
  const [moving, setMoving] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  const cabin = useCallback((f: number, g: Grid) => {
    const x = Math.round((f % g.cols) * g.stepX + (g.stepX - g.u * (ROWS + 9)) / 2), y = Math.floor(f / g.cols) * g.stepY + g.u;
    return { x, y, w: g.u * (ROWS + 9), h: Math.round(g.u * 8.6) };
  }, []);

  const outline = useCallback((c: CanvasRenderingContext2D, f: number, g: Grid, grow: number) => {
    const { x, y, w, h } = cabin(f, g), u = g.u, l = x - grow, r = x + w + grow, t = y - grow, b = y + h + grow, m = y + h / 2;
    c.beginPath();
    c.moveTo(l + u * 5.5, t);
    c.lineTo(r - u * 8, t);
    c.bezierCurveTo(r - u * 4.6, t, r - u * 2.6, m - u * 2.4, r, m - u * 0.9);
    c.lineTo(r, m + u * 0.9);
    c.bezierCurveTo(r - u * 2.6, m + u * 2.4, r - u * 4.6, b, r - u * 8, b);
    c.lineTo(l + u * 5.5, b);
    c.bezierCurveTo(l + u * 2.6, b, l + u * 0.4, m + u * 2, l, m);
    c.bezierCurveTo(l + u * 0.4, m - u * 2, l + u * 2.6, t, l + u * 5.5, t);
    c.closePath();
  }, [cabin]);

  /** Paints a frame. Only the new people are painted when time simply moves on. */
  const paint = useCallback((d: Day, r: Run, next: Frame, whole: boolean) => {
    const el = canvas.current, g = grid.current, c = el?.getContext("2d");
    if (!el || !c || !g) return;
    const before = drawn.current;
    const all = whole || !before || next.upTo < before.upTo || next.tested !== before.tested || next.ring !== before.ring;
    const s = Math.max(1, g.u - Math.max(1, Math.round(g.u * 0.2)));
    const put = (f: number, seat: number) => {
      const { x, y } = cabin(f, g), row = Math.floor(seat / 6), lane = seat % 6;
      c.fillRect(x + (row + 4) * g.u, Math.round(y + g.u * 0.9) + (lane + (lane > 2 ? 1 : 0)) * g.u, s, s);
    };
    if (all) {
      c.clearRect(0, 0, el.width, el.height);
      for (let f = 0; f < FLIGHTS; f++) {
        c.fillStyle = PAINT.cabin; outline(c, f, g, 0); c.fill();
        const { x, y, h } = cabin(f, g), m = y + h / 2;
        c.fillStyle = PAINT.glass; c.beginPath(); c.moveTo(x + g.u * 1.5, m - g.u * 1.9); c.quadraticCurveTo(x + g.u * 0.9, m, x + g.u * 1.5, m + g.u * 1.9);
        c.lineTo(x + g.u * 2.8, m + g.u * 2.3); c.quadraticCurveTo(x + g.u * 2.1, m, x + g.u * 2.8, m - g.u * 2.3); c.fill();
        if (f < next.tested && f !== r.blamed) { c.strokeStyle = PAINT.fresh; c.lineWidth = Math.max(1, g.u * 0.45); outline(c, f, g, g.u * 0.2); c.stroke(); }
      }
      c.fillStyle = PAINT.idle;
      for (let i = 0; i < d.at.length; i++) put(d.flight[i], d.seat[i]);
    }
    const from = all ? 0 : before!.upTo;
    for (const [code, ink] of [[1, PAINT.old], [2, PAINT.fresh], [3, PAINT.bad]] as const) {
      c.fillStyle = ink;
      for (let i = from; i < next.upTo; i++) if (r.mark[i] === code) put(d.flight[i], d.seat[i]);
    }
    if (next.ring) { c.strokeStyle = PAINT.ring; c.lineWidth = Math.max(2 * g.ratio, g.u * 0.9); outline(c, d.broken, g, g.u * 0.9); c.stroke(); }
    drawn.current = next;
  }, [cabin, outline]);

  const last = useCallback((d: Day, w: Way): Frame => ({ upTo: d.at.length, clock: DAY, tested: w === "first" ? d.broken + 1 : 0, ring: true }), []);
  const show = useCallback((d: Day, r: Run, next: Frame, whole = false) => { paint(d, r, next, whole); setFrame(next); }, [paint]);

  const start = useCallback((d: Day, r: Run, speed = 1) => {
    cancelAnimationFrame(film.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setMoving(false); show(d, r, last(d, r.way), true); return; }
    const cut = r.way === "average" ? BAKE : r.way === "flights" ? r.knew ?? DAY : 0;
    const tests = r.way === "first" ? d.broken + 1 : 0;
    const steps = [
      { ms: r.way === "first" ? 2200 : r.way === "average" ? 900 : 3600, from: 0, to: cut },
      { ms: r.way === "average" ? 900 : 1300, from: cut, to: cut },
      { ms: r.way === "average" ? 3600 : 1700, from: cut, to: DAY },
    ];
    const zero = performance.now();
    let said = 0;
    setMoving(true);
    const tick = (now: number) => {
      let t = Math.max(0, now - zero) * speed, i = 0;
      while (i < 3 && t >= steps[i].ms) { t -= steps[i].ms; i++; }
      if (i === 3) { setMoving(false); show(d, r, last(d, r.way), true); return; }
      const part = t / steps[i].ms, clock = steps[i].from + (steps[i].to - steps[i].from) * part;
      let upTo = drawn.current && drawn.current.upTo < d.at.length && drawn.current.clock <= clock ? drawn.current.upTo : 0;
      while (upTo < d.at.length && d.at[upTo] < clock) upTo++;
      const next: Frame = {
        clock, upTo, tested: i === 0 ? Math.floor(tests * part) : tests,
        ring: r.way !== "average" && r.answer === "stopped" && i > 0,
      };
      paint(d, r, next, false);
      if (now - said > 90) { said = now; setFrame(next); }
      film.current = requestAnimationFrame(tick);
    };
    drawn.current = null;
    film.current = requestAnimationFrame(tick);
  }, [last, paint, show]);

  const fresh = useRef({ day, run, moving });
  useEffect(() => { fresh.current = { day, run, moving }; });

  useBrowserLayout(() => {
    const el = box.current, cv = canvas.current;
    if (!el || !cv) return;
    let first = true;
    const measure = () => {
      const width = el.clientWidth, ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      const g = fit(width, width < 700 ? 470 : Math.max(420, Math.min(560, window.innerHeight * 0.56)), ratio);
      const old = grid.current;
      if (old && old.cols === g.cols && old.u === g.u && old.stepX === g.stepX) return;
      grid.current = g;
      cv.width = Math.round(width * ratio); cv.height = Math.ceil(FLIGHTS / g.cols) * g.stepY + g.u;
      cv.style.height = `${cv.height / ratio}px`;
      setSize(g);
      const now = fresh.current, keep = drawn.current ?? last(now.day, now.run.way);
      if (first) { first = false; start(now.day, now.run, 1.6); } else paint(now.day, now.run, keep, true);
    };
    const eye = new ResizeObserver(measure);
    measure(); eye.observe(el);
    return () => { eye.disconnect(); cancelAnimationFrame(film.current); };
  }, [last, paint, start]);

  const choose = (w: Way) => {
    setWay(w); setPicked(null); start(day, runs[w]);
    const el = box.current;
    if (el && el.getBoundingClientRect().bottom > window.innerHeight && el.clientHeight < window.innerHeight * 0.8) {
      el.scrollIntoView({ block: "end", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };
  const another = () => {
    const next = 1 + ((seed * 7919 + 13) % 9973), d = makeDay(next);
    setSeed(next); setPicked(null); start(d, play(d, way, share / 100));
  };
  const resize = (value: number) => {
    cancelAnimationFrame(film.current); setMoving(false); setShare(value);
    show(day, play(day, way, value / 100), last(day, way), true);
  };

  const under = (e: PointerEvent) => {
    const g = grid.current, area = canvas.current?.getBoundingClientRect();
    if (!g || !area) return null;
    const col = Math.floor(((e.clientX - area.left) * g.ratio) / g.stepX), row = Math.floor(((e.clientY - area.top) * g.ratio) / g.stepY);
    const f = row * g.cols + col;
    return col >= 0 && col < g.cols && f >= 0 && f < FLIGHTS ? f : null;
  };
  const keys = (e: KeyboardEvent) => {
    const g = grid.current, by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: g?.cols ?? 1, ArrowUp: -(g?.cols ?? 1) }[e.key];
    if (e.key === "Escape") setPicked(null);
    if (by === undefined) return;
    e.preventDefault();
    setPicked((p) => (p === null ? day.broken : Math.min(FLIGHTS - 1, Math.max(0, p + by))));
  };

  const told = useMemo(() => {
    if (picked === null) return "";
    let good = 0, bad = 0;
    for (let i = 0; i < frame.upTo; i++) if (day.flight[i] === picked) { if (run.mark[i] === 3) bad++; else good++; }
    return `Flight ${picked + 1}: ${good} of ${day.booked[picked]} checked in${bad ? `, ${bad} could not` : ""}`;
  }, [picked, frame.upTo, day, run]);

  const spot = (f: number) => {
    if (!size) return undefined;
    const { x, y, w, h } = cabin(f, size), k = size.ratio, mid = (x + w / 2) / k, width = size.stepX * size.cols / k;
    const side = mid < width * 0.3 ? "left" : mid > width * 0.7 ? "right" : "mid";
    return { side, style: { left: side === "left" ? x / k : side === "right" ? (x + w) / k : mid, top: (y + h) / k + 7 } };
  };
  const name = `flight ${day.broken + 1}`;
  const reached = useMemo(() => { let n = 0; for (let i = 0; i < day.at.length; i++) if (day.flight[i] === day.broken && run.mark[i] !== 3) n++; return n; }, [day, run]);
  const label = way === "average" && run.answer === "released" ? `Flight ${day.broken + 1}: ${reached} of ${day.booked[day.broken]} checked in`
    : way === "first" ? `Flight ${day.broken + 1}: 3 of 3 tests failed`
      : run.hit ? `Flight ${day.broken + 1}: ${people(run.hit)} stuck` : `Flight ${day.broken + 1} is broken`;
  const flag = frame.ring && picked === null ? spot(day.broken) : undefined, lens = picked !== null ? spot(picked) : undefined;

  const result = way === "average"
    ? run.answer === "released"
      ? `${run.tried} people tried the new version for ${BAKE} minutes${run.failed ? `, and ${run.failed} failed` : " and all was fine"}, so everybody got it. At the end of the day the average is ${pct(run.allTried - run.allFailed, run.allTried)}${run.allTried - run.allFailed >= 0.99 * run.allTried ? ". The limit is 99%, so nothing stops it." : ", just under the limit of 99%."}`
      : run.tried === 0 ? `Nobody got the new version in the first ${BAKE} minutes, so there was nothing to judge. The release waits.`
        : `This time ${run.failed} of ${run.tried} failed in the first ${BAKE} minutes, so the average stopped it. That is partly luck. In ${Math.round(100 * letsItOut(share / 100))} of 100 releases like this one, it goes out.`
    : way === "flights"
      ? run.answer === "stopped"
        ? `The failures on ${name} stop the release. The average at that moment is ${pct(run.tried - run.failed, run.tried)}.`
        : `Only ${people(run.hit)} on ${name} got the new version all day. That is not enough to decide, so the release does not go on.`
      : `Test check-ins run on each flight before any passenger gets the new version. Three fail on ${name}, and the release stops.`;
  const live = useMemo(() => {
    let all = 0, bad = 0;
    for (let i = 0; i < frame.upTo; i++) if (run.isNew[i]) { all++; if (run.mark[i] === 3) bad++; }
    return all ? ` New version: ${pct(all - bad, all)} of ${all.toLocaleString("en-US")} worked.` : "";
  }, [frame.upTo, run]);
  const outcome = (r: Run) => ({
    people: r.hit ? `${people(r.hit)} stuck` : "Nobody stuck",
    time: r.answer === "stopped" ? `Stopped after ${span(r.knew ?? 0)}` : r.answer === "wait" ? "Not enough data in a day" : "Nothing stops it",
  });

  return (
    <section className={styles.stage} aria-labelledby="head">
      <div className={styles.top}>
        <h1 id="head"><span>The release is green.</span> <span>One flight cannot check in.</span></h1>
        <p>A new version of online check-in goes live, and it is broken for one flight. Every small square is one passenger of the day. Your dashboard sees one average. What do you look at?</p>
      </div>
      <div className={styles.ways} role="group" aria-label="What do you look at?">
        {WAYS.map((w) => {
          const o = outcome(runs[w]);
          return (
            <button key={w} type="button" aria-pressed={w === way} onClick={() => choose(w)}>
              <strong>{NAMES[w]}</strong><span className={styles.hit}>{o.people}</span><span>{o.time}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.say}>
        <p className={styles.result}>{moving ? (way === "first" && frame.clock === 0 ? `Test check-ins: flight ${Math.max(1, frame.tested)} of ${FLIGHTS}` : `${span(frame.clock)} after the start.${live}`) : result}</p>
        <span className={styles.hidden} role="status">{moving ? "" : result}</span>
      </div>
      <div className={styles.field} ref={box} tabIndex={0} role="group" onKeyDown={keys} onBlur={() => setPicked(null)}
        aria-label={`${FLIGHTS} flights with ${day.at.length.toLocaleString("en-US")} passengers. Use the arrow keys to read each flight.`}
        onPointerMove={(e) => setPicked(under(e))} onPointerLeave={() => setPicked(null)} onPointerDown={(e) => setPicked(under(e))}>
        <canvas ref={canvas} aria-hidden="true" />
        {flag ? <span className={`${styles.tag} ${styles[flag.side]}`} style={flag.style} aria-hidden="true">{label}</span> : null}
        {lens ? <span className={`${styles.tag} ${styles.lens} ${styles[lens.side]}`} style={lens.style} role="status">{told}</span> : null}
      </div>
      <div className={styles.foot}>
        <ul className={styles.key}>
          <li><i style={{ background: PAINT.fresh }} />checked in, new version</li>
          <li><i style={{ background: PAINT.old }} />checked in, old version</li>
          <li><i style={{ background: PAINT.bad }} />could not check in</li>
        </ul>
        <label className={styles.share}>
          <span>People who get the new version during the test: <b>{share}%</b></span>
          <input type="range" min={1} max={50} value={share} onChange={(e) => resize(Number(e.target.value))} />
        </label>
        <button type="button" className={styles.plain} onClick={another}>Try another day</button>
      </div>
      <p className={styles.note}>With a bigger test you find out sooner, and checking every flight still stops after about three people. The test check-ins here take {TEST_SECONDS} second each, up to {TESTS} on a flight.</p>
    </section>
  );
}
