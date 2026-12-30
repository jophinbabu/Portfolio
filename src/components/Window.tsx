"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { Pause, Play as PlayIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEMOS } from "@/lib/demos";

/** The films behind the portrait, and which part of each one shows beside it. */
const FILMS: [slug: string, x: string][] = [
  ["one-late-plane", "38%"], ["lift-the-floor", "45%"], ["ask-every-flight", "88%"], ["bloodlink", "100%"], ["until-somebody-says-no", "35%"], ["guilty-part", "50%"],
];
const title = (slug: string) => DEMOS.find((d) => d.slug === slug)!.title;

/** The circle behind the portrait. It starts orange, then plays each demo once and opens the next. A click opens the one that is on. */
export default function Window({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState<number | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [opening, setOpening] = useState(false);
  const [moving, setMoving] = useState(false);
  const [seen, setSeen] = useState(true);
  const art = useRef<HTMLDivElement>(null);
  const shown = opening && next !== null ? next : now ?? 0, [slug] = FILMS[shown];

  // The first film waits until the page has loaded. People who ask for less motion or data get a still picture.
  useEffect(() => {
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const calm = save || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = () => { if (calm) return setNow(0); setMoving(true); setNext(0); };
    let timer = 0;
    const wait = () => { timer = window.setTimeout(start, calm ? 0 : 900); };
    if (document.readyState === "complete") wait(); else window.addEventListener("load", wait, { once: true });
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 });
    watch.observe(art.current!);
    return () => { window.clearTimeout(timer); window.removeEventListener("load", wait); watch.disconnect(); };
  }, []);

  useEffect(() => {
    const films = [...art.current!.querySelectorAll("video")];
    films.forEach((f) => { if (moving && seen && (f.dataset.film !== "next" || opening)) f.play().catch(() => {}); else f.pause(); });
  }, [moving, seen, now, next, opening]);

  const ready = useCallback(() => setOpening(true), []);
  const opened = () => { setNow(next); setNext(null); setOpening(false); };
  const ended = () => { if (next === null) setNext(((now ?? 0) + 1) % FILMS.length); };

  const film = (i: number, role: "now" | "next") => (
    <video key={FILMS[i][0]} data-film={role} data-open={role === "next" && opening} src={`/play/${FILMS[i][0]}.mp4`} poster={`/play/${FILMS[i][0]}-still.webp`}
      style={{ objectPosition: `${FILMS[i][1]} 50%` }} muted playsInline preload={role === "next" || moving ? "auto" : "none"} tabIndex={-1}
      onCanPlay={role === "next" ? ready : undefined} onEnded={role === "now" ? ended : undefined} onAnimationEnd={role === "next" ? opened : undefined} />
  );
  const open = () => sendGAEvent("event", "play_open", { demo: slug, from: "hero" });

  return (
    <div className="hero-art" ref={art}>
      <Link className="sun" href={`/play/${slug}`} prefetch={false} onClick={open} tabIndex={-1} aria-hidden="true">
        {now !== null && film(now, "now")}
        {next !== null && <span key={`o${next}`} className="sun-edge" data-open={opening} />}
        {next !== null && film(next, "next")}
      </Link>
      {children}
      <p className="behind" data-on={now !== null || opening}>
        <Link href={`/play/${slug}`} prefetch={false} onClick={open}>
          <span>Playing behind me</span>
          <strong>{title(slug)}<svg className="card-arrow" viewBox="0 0 24 24" aria-hidden><path d="M7 17 17 7M8 7h9v9" /></svg></strong>
        </Link>
        <button type="button" onClick={() => setMoving(!moving)} aria-label={moving ? "Pause the film behind the portrait" : "Play the film behind the portrait"}>
          {moving ? <Pause size={18} aria-hidden /> : <PlayIcon size={18} aria-hidden />}
        </button>
      </p>
    </div>
  );
}
