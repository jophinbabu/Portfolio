"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CLOSE, OPEN, SENT, STORY, WANTED, clock } from "./lib/day.ts";
import { JUICES, MISSED, TAKEN, juiceAt } from "./lib/juice.ts";
import type { Shelf, Spot } from "./lib/scene.ts";
import styles from "./zero.module.css";

const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (tell: () => void) => { const m = matchMedia(CALM); m.addEventListener("change", tell); return () => m.removeEventListener("change", tell); };
const LAST = STORY[SENT - 1];

/** The shelf without 3D: while it loads, and for browsers that cannot draw it. */
function FlatShelf({ hour, late }: { hour: number; late: boolean }) {
  return (
    <div className={styles.flat} aria-hidden="true">
      {Array.from({ length: SENT }, (_, slot) => {
        const gone = hour >= STORY[TAKEN.indexOf(slot)], n = MISSED.indexOf(slot), came = late && n >= 0 && hour >= STORY[SENT + n];
        return <i key={slot} data-state={came ? "empty" : gone ? "gone" : "full"} style={{ "--juice": JUICES[juiceAt(slot)].color } as React.CSSProperties} />;
      })}
    </div>
  );
}

export default function Day() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), shelf = useRef<Shelf | null>(null);
  const [view, setView] = useState<"loading" | "3d" | "flat">("loading");
  const [spots, setSpots] = useState<Spot[]>([]);
  const [hour, setHour] = useState(OPEN);
  const [late, setLate] = useState(false);
  const [closed, setClosed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const calm = useSyncExternalStore(watchCalm, () => matchMedia(CALM).matches, () => false);

  useEffect(() => {
    let gone = false, watch: ResizeObserver | null = null;
    (async () => {
      const [{ Shelf }] = await Promise.all([import("./lib/scene.ts"), document.fonts.load("800 100px 'Rubik Variable'", "Orange")]);
      if (gone || !canvas.current || !stage.current) return;
      const made = new Shelf(canvas.current, "'Rubik Variable', sans-serif");
      shelf.current = made;
      const measure = () => { const box = stage.current?.getBoundingClientRect(); if (box?.width) setSpots(made.layout(Math.round(box.width), Math.round(box.height))); };
      measure();
      watch = new ResizeObserver(measure); watch.observe(stage.current);
      setView("3d");
    })().catch(() => { if (!gone) { shelf.current = null; setView("flat"); } });
    return () => { gone = true; watch?.disconnect(); shelf.current?.dispose(); shelf.current = null; };
  }, []);

  useEffect(() => { shelf.current?.show(hour, late); }, [hour, late, view]);

  const move = useCallback((to: number) => { setHour(to); if (to >= CLOSE) { setClosed(true); setPlaying(false); } }, []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0, before = 0, at = hour;
    const step = (time: number) => {
      const passed = before ? Math.min(0.05, (time - before) / 1000) : 0; before = time;
      at = Math.min(CLOSE, at + passed * (late ? 1.35 : at < LAST + 0.6 ? 1.5 : 3.2));
      move(at);
      if (at < CLOSE) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // The day runs on from where it stands when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, late, move]);

  const sold = useMemo(() => STORY.slice(0, SENT).filter((t) => t <= hour).length, [hour]);
  const missed = useMemo(() => STORY.slice(SENT).filter((t) => t <= hour).length, [hour]);
  const evening = hour >= CLOSE, told = late && evening;

  const press = () => {
    if (playing) return setPlaying(false);
    if (evening && !late) { setLate(true); if (calm) return move(CLOSE); setHour(LAST); return setPlaying(true); }
    if (evening) { setLate(false); setClosed(false); if (calm) return setHour(OPEN); setHour(OPEN); return setPlaying(true); }
    if (calm) return move(CLOSE);
    setPlaying(true);
  };
  const label = playing ? "Pause" : evening ? (late ? "Play the day again" : "Show who came later") : hour > OPEN ? "Go on" : "Start the day";
  const line = told ? `${WANTED - SENT} more people wanted a bottle. The report has no place for them.`
    : evening ? "Everything sold, nothing came back. The report calls it a perfect day."
    : late ? "Every empty bottle is a person who found nothing."
    : hour > LAST ? `The last bottle went at ${clock(LAST)}.`
    : hour > OPEN ? "The shop is open." : `${SENT} bottles arrive. They stay fresh for three days.`;

  return (
    <section className={styles.day} aria-labelledby="title">
      <div className={styles.intro}>
        <h1 id="title">Zero returns is not good news</h1>
        <p>A shop gets {SENT} bottles of fresh juice. In the evening all of them are sold and none come back. Run the day and see what the report leaves out.</p>
      </div>
      <div className={styles.stage} ref={stage} role="img" aria-label={`A shelf with ${SENT - sold} full bottles${late ? ` and ${missed} empty ones, one for each person who found nothing` : ""}`}>
        {view !== "3d" && <FlatShelf hour={hour} late={late} />}
        <canvas ref={canvas} className={styles.canvas} data-on={view === "3d"} />
        {late && spots.length > 0 && MISSED.map((slot, n) => hour >= STORY[SENT + n] && (
          <span key={slot} className={styles.came} style={{ left: spots[slot].x, top: spots[slot].y }}>{clock(STORY[SENT + n]).replace(" PM", "")}<i> PM</i></span>
        ))}
      </div>
      <div className={styles.edge}>
        <div className={styles.run}>
          <b className={styles.clock}>{clock(hour)}</b>
          <label className={styles.track}>
            <span className={styles.hidden}>Time of day</span>
            <input type="range" min={OPEN} max={CLOSE} step={0.05} value={hour} aria-valuetext={clock(hour)}
              onChange={(e) => { setPlaying(false); move(Number(e.target.value)); }} style={{ "--at": `${((hour - OPEN) / (CLOSE - OPEN)) * 100}%` } as React.CSSProperties} />
          </label>
          <button className={styles.main} onClick={press}>{label}</button>
        </div>
        <dl className={styles.tags}>
          <div><dt>Sent</dt><dd>{SENT}</dd></div>
          <div><dt>Sold</dt><dd>{sold}</dd></div>
          <div data-star={evening}><dt>Came back</dt><dd>{evening ? 0 : "?"}</dd></div>
          {late && <div className={styles.ghost}><dt>Found nothing</dt><dd>{missed}</dd></div>}
        </dl>
        <p className={styles.line} aria-live="polite">{line}{told && <> <a href="#plans">Now let a plan learn from this day</a></>}{closed && !late && evening && " But the shelf was empty for nine hours."}</p>
      </div>
    </section>
  );
}
