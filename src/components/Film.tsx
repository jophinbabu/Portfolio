"use client";

import { useEffect, useRef } from "react";

/** One silent preview. It loads and runs only on the screen, and stays still for people who ask for less motion or data. */
export default function Film({ slug }: { slug: string }) {
  const film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = film.current!, save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (save || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.play().catch(() => {}); else el.pause(); }, { threshold: 0.4 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <video ref={film} src={`/play/${slug}.mp4`} poster={`/play/${slug}-still.webp`} muted playsInline preload="none" aria-hidden tabIndex={-1} />;
}
