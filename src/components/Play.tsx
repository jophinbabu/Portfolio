"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { Pause, Play as PlayIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DEMOS } from "@/lib/demos";

/** None of these plays in the circle at the top (Window.tsx), so the page shows ten different demos. */
const ROW = ["still-waiting", "pay-once", "zero-returns", "the-shadow-stays"].map((slug) => DEMOS.find((d) => d.slug === slug)!);

/** Moving previews of four demos. A film loads and runs only while its tile is on the screen. */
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
      <div className="section-head">
        <h2 id="play-title">Play with my work</h2>
        <button type="button" className="play-pause" onClick={() => setMoving(!moving)}>
          {moving ? <Pause size={18} aria-hidden /> : <PlayIcon size={18} aria-hidden />}
          <span>{moving ? "Pause previews" : "Play previews"}</span>
        </button>
      </div>
      <p className="play-why">Each one starts with a real problem. <Link className="text-link" href="/play">See all {DEMOS.length} demos</Link></p>
      <ul className="play-tiles" ref={list}>
        {ROW.map((t) => (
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
