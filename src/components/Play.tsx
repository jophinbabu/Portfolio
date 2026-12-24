"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { Pause, Play as PlayIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** The first two are large. */
const TILES = [
  { slug: "bloodlink", title: "Follow one bag of blood", note: "A small BloodLink. Try to give the bag to the wrong patient." },
  { slug: "guilty-part", title: "The guilty part", note: "A broken crane comes apart in the air to find its own fault." },
  { slug: "still-waiting", title: "Still waiting", note: "The lab has finished. Find out why the doctor sees nothing." },
  { slug: "wrong-person", title: "Log in as the wrong person", note: "A building that is a real database. Who can see too much?" },
  { slug: "does-your-agent-leak", title: "Does your agent leak?", note: "Pick the tools of an AI agent and see if a stranger can empty it." },
  { slug: "the-shadow-stays", title: "The shadow stays", note: "10,000 people, no names, and one patient you can still find." },
  { slug: "draw-your-key", title: "Draw your own key", note: "Draw a line. It becomes a steel key with twelve secret words." },
  { slug: "wet-hours", title: "Wet hours", note: "Four dishes grow the mold of one summer in Dubai." },
  { slug: "quiet-shelf", title: "The quiet shelf", note: "A dark store lit only by its sales. One shelf goes silent." },
  { slug: "unroll-the-cup", title: "Unroll the cup", note: "Put a café name on a paper cup, then unroll it for the printer." },
];

/** Moving previews of the demos. A film loads and runs only while its tile is on the screen. */
export default function Play() {
  const list = useRef<HTMLUListElement>(null);
  const [moving, setMoving] = useState(false);

  // People who ask for less motion or less data see still pictures, until they press the button.
  useEffect(() => {
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!save && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) queueMicrotask(() => setMoving(true));
  }, []);

  useEffect(() => {
    const films = [...list.current!.querySelectorAll("video")];
    if (!moving) { films.forEach((f) => f.pause()); return; }
    const watch = new IntersectionObserver((seen) => seen.forEach(({ target, isIntersecting }) => {
      const film = target as HTMLVideoElement;
      if (isIntersecting) film.play().catch(() => {}); else film.pause();
    }), { threshold: 0.25 });
    films.forEach((f) => watch.observe(f));
    return () => watch.disconnect();
  }, [moving]);

  return (
    <section id="play" className="play wrap" aria-labelledby="play-title">
      <div className="selected-head">
        <h2 id="play-title">Play with my work</h2>
        <button type="button" className="play-pause" onClick={() => setMoving(!moving)}>
          {moving ? <Pause size={18} aria-hidden /> : <PlayIcon size={18} aria-hidden />}
          {moving ? "Pause previews" : "Play previews"}
        </button>
      </div>
      <ul className="play-tiles" ref={list}>
        {TILES.map((t) => (
          <li key={t.slug}>
            <Link className="card" href={`/play/${t.slug}`} prefetch={false} onClick={() => sendGAEvent("event", "play_open", { demo: t.slug })}>
              <span className="card-stage"><video src={`/play/${t.slug}.mp4`} poster={`/play/${t.slug}-still.webp`} muted loop playsInline preload="none" aria-hidden tabIndex={-1} /></span>
              <span className="card-title">{t.title}<svg className="card-arrow" viewBox="0 0 24 24" aria-hidden><path d="M7 17 17 7M8 7h9v9" /></svg></span>
              <span className="card-note">{t.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
