"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { bestQuestion, chances, isSure } from "./lib/find.ts";
import type { Asked, Chance } from "./lib/find.ts";
import { BOX, BOXES, DEVICE } from "./lib/map.ts";
import type { BoxId } from "./lib/map.ts";
import { FIRST, dice, makeNight, reply } from "./lib/night.ts";
import type { Airport } from "./lib/scene.ts";
import { answerText, clock, notes, percent, says, storyName, whyAsk } from "./lib/words.ts";
import styles from "./lift.module.css";

const MOST = 12;
const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (tell: () => void) => { const m = matchMedia(CALM); m.addEventListener("change", tell); return () => m.removeEventListener("change", tell); };

type Entry = { kind: "call"; n: number } | { kind: "asked"; n: number; answer: Asked } | { kind: "restart"; n: number; box: BoxId };

function anotherNight(old: number) {
  for (let seed = old + 1 + Math.floor(Math.random() * 1e6); ; seed++) {
    const truth = BOXES[Math.floor(dice(seed)() * BOXES.length)].id;
    if (makeNight(seed, truth).calls.length >= 7) return { seed, truth };
  }
}

export default function Floor() {
  const hero = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null);
  const airport = useRef<Airport | null>(null);
  const [view, setView] = useState<"loading" | "3d" | "flat">("loading");
  const [pick, setPick] = useState(FIRST);
  const [entries, setEntries] = useState<Entry[]>([{ kind: "call", n: 1 }]);
  const [lifted, setLifted] = useState(false);
  const [held, setHeld] = useState(false);
  const [solved, setSolved] = useState<BoxId | null>(null);
  const [focus, setFocus] = useState<BoxId | null>(null);
  const touched = useRef(false);
  const calm = useSyncExternalStore(watchCalm, () => matchMedia(CALM).matches, () => false);

  const night = useMemo(() => makeNight(pick.seed, pick.truth), [pick]);
  const count = entries.filter((e) => e.kind === "call").length;
  const calls = useMemo(() => night.calls.slice(0, count), [night, count]);
  const asked = useMemo(() => entries.flatMap((e) => (e.kind === "asked" ? [e.answer] : [])), [entries]);
  const cleared = useMemo(() => entries.flatMap((e) => (e.kind === "restart" ? [e.box] : [])), [entries]);
  const now = calls.at(-1)?.at ?? 0;
  const list: Chance[] = useMemo(() => {
    const all = chances(calls, asked, now).filter((c) => !cleared.includes(c.story as BoxId));
    const sum = all.reduce((s, c) => s + c.p, 0);
    return all.map((c) => ({ ...c, p: c.p / sum }));
  }, [calls, asked, cleared, now]);
  const top = list[0], sure = !solved && isSure(top, calls.length + asked.length + cleared.length);
  const question = useMemo(() => (solved || sure ? null : bestQuestion(calls, asked, now)), [calls, asked, now, solved, sure]);
  const more = Math.min(MOST, night.calls.length);

  const nextCall = useCallback(() => setEntries((old) => {
    const n = old.filter((e) => e.kind === "call").length;
    return n < more ? [...old, { kind: "call", n: n + 1 }] : old;
  }), [more]);

  // The phone rings again every few seconds.
  useEffect(() => {
    if (solved || held || calm || view === "loading" || count >= more) return;
    const timer = setInterval(() => { if (!document.hidden) nextCall(); }, count < 4 ? 1700 : 3400);
    return () => clearInterval(timer);
  }, [solved, held, calm, view, count, more, nextCall]);

  // The floor lifts by itself once, if the visitor did not touch it.
  useEffect(() => {
    if (count !== 4 || touched.current) return;
    const timer = setTimeout(() => { if (!touched.current) setLifted(true); }, 900);
    return () => clearTimeout(timer);
  }, [count]);

  useEffect(() => {
    let gone = false, watch: ResizeObserver | null = null;
    (async () => {
      const { Airport } = await import("./lib/scene.ts");
      if (gone || !canvas.current) return;
      const made = new Airport(canvas.current);
      const measure = () => {
        const box = hero.current?.getBoundingClientRect(), s = stage.current?.getBoundingClientRect();
        if (box && s) made.layout(Math.round(box.width), Math.round(box.height), { left: s.left - box.left, top: s.top - box.top, width: s.width, height: s.height });
      };
      airport.current = made;
      measure();
      watch = new ResizeObserver(measure);
      watch.observe(hero.current!); watch.observe(stage.current!);
      setView("3d");
    })().catch(() => { if (!gone) { airport.current = null; setView("flat"); } });
    return () => { gone = true; watch?.disconnect(); airport.current?.dispose(); airport.current = null; };
  }, []);

  useEffect(() => { if (view === "3d") airport.current?.setLift(lifted, calm); }, [view, lifted, calm]);
  useEffect(() => {
    if (view === "3d") airport.current?.show({ calls, p: Object.fromEntries(list.map((c) => [c.story, c.p])), solved, focus }, calm);
  }, [view, calls, list, solved, focus, calm]);
  // Labels follow their point in the scene.
  useEffect(() => {
    if (view !== "3d") return;
    const stop = [...tags.current!.querySelectorAll<HTMLElement>("[data-box],[data-device]")].map((el) =>
      airport.current!.follow(el, el.dataset.box ? { box: el.dataset.box as BoxId } : { device: el.dataset.device! }));
    return () => stop.forEach((s) => s());
  }, [view, calls]);

  const lift = () => { touched.current = true; setLifted(!lifted); };
  const ask = () => {
    if (!question) return;
    const answer = reply(night, question, dice(pick.seed * 31 + entries.length));
    setEntries((old) => [...old, { kind: "asked", n: count, answer }]);
  };
  const restart = (box: BoxId) => {
    if (box === night.truth) { setSolved(box); setFocus(null); if (!touched.current) setLifted(true); } else setEntries((old) => [...old, { kind: "restart", n: count, box }]);
  };
  const again = () => {
    setPick(anotherNight(pick.seed)); setEntries([{ kind: "call", n: 1 }]); setSolved(null); setFocus(null); setHeld(false);
  };
  const rows = list.filter((c, i) => i < 4);
  const latest = calls.at(-1)!;

  return (
    <>
      <section className={styles.hero} ref={hero} aria-labelledby="title" data-lifted={lifted}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" data-on={view === "3d"} />
        <div className={styles.intro}>
          <h1 id="title">Lift the floor</h1>
          <p>It is 3 am at an airport, and the IT desk phone keeps ringing. The calls sound like different problems. Under the floor, one box is broken.</p>
          <div className={styles.buttons}>
            <button type="button" className={styles.main} aria-pressed={lifted} onClick={lift}>{lifted ? "Put the floor down" : "Lift the floor"}</button>
            {!solved && count < more && (calm
              ? <button type="button" className={styles.quiet} onClick={nextCall}>Take the next call</button>
              : <button type="button" className={styles.quiet} aria-pressed={held} onClick={() => setHeld(!held)}>{held ? "Let the calls in" : "Hold the calls"}</button>)}
          </div>
        </div>
        <div className={styles.stage} ref={stage}>
          {view === "flat" && <p className={styles.flat}>This browser cannot draw the airport. Everything else on this page works.</p>}
        </div>
        <div className={styles.tags} ref={tags} aria-hidden={view !== "3d"}>
          {calls.map((c, i) => <span key={c.device + c.sign} data-device={c.device} className={styles.pin} data-new={i === calls.length - 1} data-good={!!solved} aria-hidden="true">{DEVICE[c.device].place}</span>)}
          {BOXES.map((b) => {
            const p = solved ? (solved === b.id ? 1 : 0) : list.find((c) => c.story === b.id)?.p ?? 0;
            return (
              <button key={b.id} type="button" data-box={b.id} className={styles.box} data-hot={p > 0.12} data-good={solved === b.id} tabIndex={lifted ? 0 : -1}
                aria-pressed={focus === b.id} aria-label={`${b.name}. Show everything that hangs on it.`} onClick={() => setFocus(focus === b.id ? null : b.id)}>
                {b.short}{!solved && p > 0.12 && <b>{Math.round(p * 100)}%</b>}{solved === b.id && <b>fixed</b>}
              </button>
            );
          })}
        </div>
        <div className={styles.panel}>
          {solved ? (
            <div className={styles.done} role="status">
              <h2>Solved at {clock(now)}</h2>
              <p>It was the {BOX[solved].name[0].toLowerCase() + BOX[solved].name.slice(1)}, found after {count} {count === 1 ? "call" : "calls"}{asked.length ? ` and ${asked.length} ${asked.length === 1 ? "question" : "questions"}` : ""}.</p>
              {night.calls.length > count && <p>If it stayed broken until 03:50, {night.calls.length - count} more people would call.</p>}
              <button type="button" className={styles.main} onClick={again}>Take another night</button>
            </div>
          ) : (
            <>
              <h2>{sure ? `It is the ${BOX[top.story as BoxId].name[0].toLowerCase()}${BOX[top.story as BoxId].name.slice(1)}` : "What is broken?"}</h2>
              <ul className={styles.rows}>
                {rows.map(({ story, p }) => (
                  <li key={story} data-top={story === top.story}>
                    <span>{storyName(story)}</span><b>{percent(p)}</b>
                    <i style={{ transform: `scaleX(${Math.max(0.004, p)})` }} />
                    {story !== "none" && p > 0.04 && !sure && <button type="button" onClick={() => restart(story)} aria-label={`Restart: ${storyName(story)}`}>Restart it</button>}
                  </li>
                ))}
              </ul>
              {question ? (
                <div className={styles.ask}>
                  <h3>Best question for {DEVICE[latest.device].place[0] === "D" ? "desk" : "gate"} {DEVICE[latest.device].place.slice(1)}</h3>
                  <p className={styles.words}>{question.text}</p>
                  <p>{whyAsk(question)}</p>
                  <button type="button" onClick={ask}>Ask</button>
                </div>
              ) : sure ? (
                <div className={styles.ask}>
                  <p>Sure enough. No more questions needed.</p>
                  <button type="button" onClick={() => restart(top.story as BoxId)}>Restart it</button>
                </div>
              ) : <p className={styles.ask}>This caller has nothing new to tell. Wait for the next call.</p>}
            </>
          )}
        </div>
        <ol className={styles.log} aria-label="Calls, newest first" tabIndex={0}>
          {[...entries].reverse().map((e) => {
            if (e.kind === "call") {
              const c = night.calls[e.n - 1], place = DEVICE[c.device].place;
              return <li key={`c${e.n}`}><time>{clock(c.at)}</time><b className={styles.sign}>{place}</b><span>{says(c)}</span></li>;
            }
            if (e.kind === "asked") return <li key={`a${e.answer.device}${e.answer.signs}`} data-kind="asked"><time>{clock(night.calls[e.n - 1].at)}</time><b className={styles.sign}>{DEVICE[e.answer.device].place}</b><span>{answerText(e.answer)}</span></li>;
            return <li key={`r${e.box}`} data-kind="restart"><time>{clock(night.calls[e.n - 1].at)}</time><span>You restarted the {BOX[e.box].name[0].toLowerCase() + BOX[e.box].name.slice(1)}. Nothing changed.</span></li>;
          })}
        </ol>
      </section>
      <Notes list={notes(calls, asked, list, now, solved)} />
    </>
  );
}

function Notes({ list }: { list: ReturnType<typeof notes> }) {
  const [copied, setCopied] = useState("");
  const copy = async (to: string, text: string[]) => {
    try { await navigator.clipboard.writeText(text.join("\n")); setCopied(to); setTimeout(() => setCopied(""), 1800); } catch { /* the text can still be selected */ }
  };
  return (
    <section className={styles.notes} aria-labelledby="notes">
      <header>
        <h2 id="notes">Then tell everyone, in their own words</h2>
        <p>While one person looks for the fault, everyone else waits for news. These three messages write themselves from the calls above, and change with every new call.</p>
      </header>
      <div className={styles.three}>
        {list.map(({ to, text }) => (
          <article key={to}>
            <h3>{to}</h3>
            <div>{text.map((t) => <p key={t}>{t}</p>)}</div>
            <button type="button" onClick={() => copy(to, text)}>{copied === to ? "Copied" : "Copy"}</button>
          </article>
        ))}
      </div>
    </section>
  );
}
