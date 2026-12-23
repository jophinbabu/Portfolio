"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Fleet from "./Fleet";
import SideView from "./SideView";
import { judge, settle, topSpeed, type Rule, type Span, type Step } from "./lib/rule";
import { Scene, type Labels, type Trip } from "./lib/scene";
import { choose, NONE, pieces, truth, type Sample } from "./lib/trip";
import { CASES, drive, LIMIT, TOWN, Van, ZONE, type CaseId } from "./lib/world";
import styles from "./dots.module.css";

const DRIVES = Object.fromEntries(CASES.map((c) => [c.id, drive(TOWN, c.wishes)])) as Record<CaseId, Sample[]>;
const round = (n: number) => Math.round(n);
const seconds = (spans: Span[]) => spans.reduce((n, [a, b]) => n + Math.max(1, Math.ceil(b) - Math.floor(a)), 0);
const clip = (spans: Span[]) => spans.map(([a, b]) => `${Math.floor(a)} to ${Math.max(Math.ceil(b), Math.floor(a) + 1)}`).join(" and ");
const SPEED_UP = 3, SETTLE_MS = 1050;

export default function BetweenTheDots() {
  const [who, setWho] = useState<CaseId | "you">("braked");
  const [own, setOwn] = useState<Sample[] | null>(null);
  const [margin, setMargin] = useState(5);
  const [limit, setLimit] = useState(LIMIT);
  const [step, setStep] = useState(0);
  const [asking, setAsking] = useState(false);
  const [shown, setShown] = useState(false);
  const [ready, setReady] = useState(false);
  const [driving, setDriving] = useState<"no" | "wait" | "go">("no");
  const [noScene, setNoScene] = useState(false);
  const [whole, setWhole] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const tags = useRef<{ block: HTMLParagraphElement | null; van: HTMLParagraphElement | null }>({ block: null, van: null });
  const pedal = useRef(false);
  const wheel = useRef(0);
  const ask = useRef(0);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pad = useRef<HTMLButtonElement>(null);

  const raw = who === "you" ? own : DRIVES[who];
  const rule: Rule = useMemo(() => ({ zone: ZONE, limit }), [limit]);
  const work = useMemo(() => {
    if (!raw) return null;
    const m = { metres: margin, kmh: margin }, kept = choose(raw, m), joined = pieces(raw, kept, NONE);
    return { kept, steps: settle(raw, kept, m, rule), joined: judge(joined, rule).verdict, joinedTop: topSpeed(joined, ZONE), real: judge(truth(raw), rule).verdict, realTop: topSpeed(truth(raw), ZONE) };
  }, [raw, margin, rule]);
  const now: Step | null = work ? work.steps[Math.min(step, work.steps.length - 1)] : null;
  const extra = useMemo(() => new Set(work ? work.steps.slice(0, step + 1).flatMap((s) => s.extra) : []), [work, step]);
  const trip: Trip | null = useMemo(() => (raw && work && now ? { raw, sent: new Set(work.kept), extra, line: now.line, finding: now.finding } : null), [raw, work, now, extra]);

  const label = useCallback((l: Labels) => {
    const put = (el: HTMLElement | null, s: { x: number; y: number }) => { if (el) el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; };
    put(tags.current.block, l.block); if (tags.current.block) tags.current.block.hidden = l.block.x < 175; put(tags.current.van, l.van);
    if (tags.current.van) { tags.current.van.hidden = !l.van.on; const text = `${Math.round(l.van.kmh)} km/h`; if (tags.current.van.textContent !== text) tags.current.van.textContent = text; }
  }, []);

  useEffect(() => {
    const el = canvas.current!;
    try {
      const s = new Scene(el, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      s.onLabels = label; s.onReady = () => queueMicrotask(() => setReady(true)); scene.current = s;
      const watch = new ResizeObserver(() => s.wake());
      watch.observe(el);
      return () => { watch.disconnect(); s.stop(); scene.current = null; };
    } catch { queueMicrotask(() => { setNoScene(true); setReady(true); }); }
  }, [label]);

  useEffect(() => { scene.current?.rule(rule.zone, rule.limit); }, [rule]);
  // A new drive plays from the start. Everything else changes the shape of the same tube.
  const played = useRef<Sample[] | null>(null);
  useEffect(() => {
    const s = scene.current;
    if (!s || !trip) return;
    if (played.current !== trip.raw) { if (who === "you") s.finish(trip); else s.play(trip); played.current = trip.raw; } else s.change(trip);
  }, [trip, who]);
  useEffect(() => { scene.current?.reveal(shown); }, [shown]);
  useEffect(() => {
    if (driving === "wait") pad.current?.scrollIntoView({ block: "nearest", behavior: scene.current?.calm ? "auto" : "smooth" });
  }, [driving]);
  useEffect(() => () => { clearTimeout(ask.current); cancelAnimationFrame(wheel.current); }, []);

  const fresh = () => { clearTimeout(ask.current); setAsking(false); setStep(0); };
  const pick = (id: CaseId) => {
    cancelAnimationFrame(wheel.current); setDriving("no"); fresh(); setShown(false); setMargin(5); setLimit(LIMIT);
    setReady(noScene); setWhole(false); scene.current?.stepBack(false);
    if (id === who && trip) scene.current?.play({ ...trip, extra: new Set(), line: work!.steps[0].line, finding: work!.steps[0].finding });
    setWho(id);
  };
  const askMore = () => {
    if (!work) return;
    if (!scene.current || scene.current.calm) { setStep(work.steps.length - 1); return; }
    setAsking(true);
    const next = (n: number) => { setStep(n); if (n < work.steps.length - 1) ask.current = window.setTimeout(() => next(n + 1), SETTLE_MS); else ask.current = window.setTimeout(() => setAsking(false), SETTLE_MS - 250); };
    next(1);
  };

  const waitToDrive = () => {
    cancelAnimationFrame(wheel.current); fresh(); setShown(false); setReady(false); setMargin(5); setLimit(LIMIT); setOwn(null); setWho("you"); setDriving("wait"); setWhole(false); scene.current?.stepBack(false); played.current = null;
    const van = new Van(TOWN, 45); scene.current?.driving([...van.samples], van.samples[0]);
  };
  const go = () => {
    const van = new Van(TOWN, 45);
    let last = performance.now(), owed = 0;
    setDriving("go");
    const tick = (time: number) => {
      owed += Math.min(0.1, (time - last) / 1000) * SPEED_UP; last = time;
      while (owed >= 0.1 && !van.done) { const v = van.v * 3.6; van.step(pedal.current ? (v > 72 ? 0 : 2.1) : v > 18 ? -2.4 : 0); owed -= 0.1; }
      const at = { t: van.t, ...pointOf(van), v: van.v * 3.6 };
      scene.current?.driving(van.samples, at);
      if (!van.done) { wheel.current = requestAnimationFrame(tick); return; }
      pedal.current = false; setDriving("no"); setReady(noScene); setOwn([...van.samples]);
    };
    wheel.current = requestAnimationFrame(tick);
  };
  const press = (on: boolean) => { pedal.current = on; if (on && driving === "wait") go(); };

  const found = now?.finding, top = now ? topSpeed(now.line, ZONE) : null, first = work?.steps[0].finding;
  const video = work ? (first!.verdict === "unsure" ? work.steps[1].asked : first!.sure) : [];
  const held = found ? found.sure.reduce((n, [a, b]) => n + b - a, 0) : 0;
  const over = (v: "yes" | "no" | "unsure") => v === "yes";
  const settled = step > 0 && found?.verdict !== "unsure";
  const van = CASES.find((c) => c.id === who)?.van ?? "You";

  return (
    <>
      <div className={styles.stage}>
        <section className={styles.view} aria-label="The drive in 3D">
          <div className={styles.canvas} data-off={noScene} tabIndex={0} role="group" aria-label="Turn the scene with the arrow keys or by dragging"
            onPointerDown={(e) => { if (e.pointerType === "touch" && !e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={(e) => { const d = drag.current; if (!d) return; scene.current?.turn(-(e.clientX - d.x) * 0.006, (e.clientY - d.y) * 0.005); drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            onKeyDown={(e) => { const by = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (by) { e.preventDefault(); scene.current?.turn(by[0], by[1]); } }}>
            <canvas ref={canvas} hidden={noScene} />
            {!noScene && (
              <div className={styles.tags} aria-hidden="true">
                <p ref={(el) => { tags.current.block = el; }} className={styles.blockTag}>Over {limit} km/h<br />in the school zone</p>
                <p ref={(el) => { tags.current.van = el; }} className={styles.vanTag} />
              </div>
            )}
            {!noScene && driving === "no" && ready && (
              <button type="button" className={styles.back} aria-pressed={whole} onPointerDown={(e) => e.stopPropagation()} onClick={() => { scene.current?.stepBack(!whole); setWhole(!whole); }}>{whole ? "Back to the school" : "See the whole drive"}</button>
            )}
            {noScene && <p className={styles.sorry}>Your browser cannot show the 3D scene. The chart below shows the same drive.</p>}
          </div>
          <p className={styles.key}>
            The ground is a map. The height is the speed.
            <span><i data-kind="dot" />A dot the tracker sent</span>
            <span><i data-kind="tube" />Where the van can have been in between</span>
            <span><i data-kind="block" />Too fast in the school zone</span>
          </p>
        </section>

        <section className={styles.panel} aria-label="What the dots say">
          <h2>Pick a drive</h2>
          <div className={styles.cases}>
            {CASES.map((c) => <button type="button" key={c.id} aria-pressed={who === c.id} onClick={() => pick(c.id)}><b>{c.van}</b>{c.about}</button>)}
            <button type="button" aria-pressed={who === "you"} onClick={waitToDrive} disabled={noScene}><b>Drive it yourself</b>One pedal, about 15 seconds</button>
          </div>

          {driving !== "no" ? (
            <div className={styles.wheel}>
              <p>{driving === "wait" ? "You are at 45 km/h and the school zone starts halfway. The limit there is 40. Press the pedal to start." : "Hold to speed up. Let go to brake."}</p>
              <button type="button" className={styles.pedal} ref={pad}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(true); }} onPointerUp={() => press(false)} onPointerCancel={() => press(false)}
                onContextMenu={(e) => e.preventDefault()} onBlur={() => press(false)}
                onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) press(true); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") press(false); }}>
                Pedal
              </button>
            </div>
          ) : (
            <div className={styles.findings} data-ready={ready && !!work} aria-live="polite">
              {work && now && found && ready ? (
                <>
                  <div className={styles.reading}>
                    <h3>If you join the dots</h3>
                    <p className={styles.verdict}>{over(work.joined) ? "Speeding" : "Not speeding"}</p>
                    <p>{over(work.joined) ? `${van} reached ${round(work.joinedTop!.most)} km/h in the zone.` : `${van} stayed at ${round(work.joinedTop!.most)} km/h or less in the zone.`}</p>
                  </div>
                  <div className={styles.reading} data-verdict={found.verdict}>
                    <h3>{settled ? `With ${extra.size} more ${extra.size === 1 ? "dot" : "dots"}` : "What the dots can prove"}</h3>
                    <p className={styles.verdict}>{found.verdict === "yes" ? "Speeding, proven" : found.verdict === "no" ? "Not speeding, proven" : "Can't tell"}</p>
                    <p>{found.verdict === "yes" ? `Wherever ${who === "you" ? "you were" : "the van was"} inside the tube, it was over ${limit} ${held < 1 ? "for a moment" : `for at least ${Math.floor(held)} ${Math.floor(held) === 1 ? "second" : "seconds"}`}.`
                      : found.verdict === "no" ? `No part of the tube touches the red block.`
                      : `The top speed in the zone was somewhere from ${round(top!.least)} to ${round(top!.most)} km/h.`}</p>
                  </div>
                  {first!.verdict === "unsure" && !settled && (
                    <button type="button" className={styles.ask} onClick={askMore} disabled={asking}>{asking ? "Asking the tracker" : `Ask about ${seconds(video)} seconds only`}</button>
                  )}
                  {(settled || first!.verdict !== "unsure") && (
                    <button type="button" className={styles.truth} aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide the real drive" : "Show the real drive"}</button>
                  )}
                  {shown && (
                    <p className={styles.reveal}>
                      The white line is every second of the drive. The real top speed in the zone was {work.realTop!.most.toFixed(1)} km/h.
                      {work.joined !== work.real && (over(work.real) ? " Joining the dots missed it." : " Joining the dots blamed a driver who did nothing wrong.")}
                    </p>
                  )}
                  <dl className={styles.counts}>
                    <div><dt>Seconds recorded</dt><dd>{raw!.length}</dd></div>
                    <div><dt>Dots sent</dt><dd>{work.kept.length}{extra.size > 0 && ` + ${extra.size}`}</dd></div>
                    <div><dt>Video worth fetching</dt><dd>{video.length ? `${seconds(video)} s` : "None"}</dd></div>
                  </dl>
                  {video.length > 0 && <p className={styles.video}>If the van has a camera, {seconds(video) > 1 ? `seconds ${clip(video)} are` : `second ${Math.floor(video[0][0])} is`} the part to fetch.</p>}
                </>
              ) : (
                <div className={styles.wait}>
                  <p>{who === "you" ? "The tracker is choosing which dots to send." : "The van is driving. The tracker notes one dot every second, then keeps only the ones it needs."}</p>
                  <button type="button" className={styles.link} onClick={() => scene.current?.skip()}>Skip to the result</button>
                </div>
              )}
            </div>
          )}
        </section>

        <div className={styles.dials}>
          <label>
            <span>Allowed error <output>{margin} m and {margin} km/h</output></span>
            <input type="range" min={1} max={10} step={1} value={margin} disabled={!work || driving !== "no"} onChange={(e) => { fresh(); setMargin(+e.target.value); }} />
            <small>A bigger error sends fewer dots and makes the tube thicker.</small>
          </label>
          <label>
            <span>Speed limit <output>{limit} km/h</output></span>
            <input type="range" min={25} max={70} step={1} value={limit} disabled={!work || driving !== "no"} onChange={(e) => { fresh(); setLimit(+e.target.value); }} />
            <small>The red block moves up and down with the limit.</small>
          </label>
        </div>
      </div>

      {work && now && raw && <SideView raw={raw} line={now.line} finding={now.finding} zone={ZONE} limit={limit} kept={work.kept} extra={extra} shown={shown} onPoint={(t) => scene.current?.point(t)} />}
      <Fleet />
    </>
  );
}
const pointOf = (v: Van) => { const [a, b] = [v.samples[v.samples.length - 1], v.samples[v.samples.length - 2]]; const f = Math.min(1, v.t - a.t); return b ? { x: a.x + (a.x - b.x) * f, y: a.y + (a.y - b.y) * f } : { x: a.x, y: a.y }; };
