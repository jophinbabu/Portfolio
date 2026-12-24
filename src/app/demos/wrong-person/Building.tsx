"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { FLATS, KINDS, person } from "./lib/house.ts";
import type { PersonId } from "./lib/house.ts";
import { CELL_H, COLS, HOLE, PAD, ROWS, SIZE, Tower } from "./lib/tower.ts";
import { windowText } from "./lib/words.ts";
import type { View } from "./lib/words.ts";
import Flat from "./Flat";
import styles from "./person.module.css";

type Props = { who: PersonId; windows: View[]; chosen: number; choose: (i: number) => void; print: string };

const pc = (n: number) => `${(n * 100).toFixed(3)}%`;

export default function Building({ who, windows, chosen, choose, print }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const tower = useRef<Tower | null>(null);
  const [plain, setPlain] = useState(false);
  const latest = useRef({ who, windows, chosen });

  useEffect(() => {
    latest.current = { who, windows, chosen };
    tower.current?.show(who, windows.map((w, i) => ({ open: w.open, wrong: w.wrong, chosen: i === chosen && !w.wrong })));
  }, [who, windows, chosen]);

  useEffect(() => {
    const el = canvas.current!, holder = box.current!;
    let t: Tower;
    try {
      t = new Tower(el, matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      queueMicrotask(() => setPlain(true));
      return;
    }
    tower.current = t;
    t.onLost = () => setPlain(true);
    const size = new ResizeObserver(() => t.resize(el.clientWidth, el.clientHeight));
    size.observe(el);
    t.resize(el.clientWidth, el.clientHeight);
    const l = latest.current;
    t.show(l.who, l.windows.map((w, i) => ({ open: w.open, wrong: w.wrong, chosen: i === l.chosen && !w.wrong })));

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = holder.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / innerWidth, y = (r.top + r.height / 2 - e.clientY) / innerHeight;
      t.look(Math.max(-1, Math.min(1, x * 1.6)), Math.max(-1, Math.min(1, y * 1.4)));
    };
    const scroll = () => {
      if (matchMedia("(hover: hover)").matches) return;
      const r = holder.getBoundingClientRect();
      t.look(0, Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)));
    };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("scroll", scroll, { passive: true });
    return () => {
      removeEventListener("pointermove", move); removeEventListener("scroll", scroll);
      size.disconnect(); t.stop(); tower.current = null;
    };
  }, []);

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
    if (!step) return;
    e.preventDefault();
    const from = Math.max(0, chosen), to = from + step;
    if (to < 0 || to >= COLS * ROWS || (Math.abs(step) === 1 && Math.floor(to / COLS) !== Math.floor(from / COLS))) return;
    choose(to);
    box.current?.querySelectorAll<HTMLButtonElement>("button")[to]?.focus();
  };

  return (
    <div ref={box} className={styles.building} style={{ aspectRatio: `${SIZE.w} / ${SIZE.h}` }}>
      {plain ? <Flat windows={windows} print={print} /> : <canvas ref={canvas} aria-hidden />}
      {FLATS.map((f, r) => (
        <span key={f} className={styles.number} aria-hidden style={{ top: pc((PAD.top + r * CELL_H + (1 - HOLE.y1) + 0.27) / SIZE.h), width: pc((PAD.left - 0.02) / SIZE.w) }}>{f}</span>
      ))}
      {KINDS.map((k, c) => (
        <span key={k.id} className={styles.kind} aria-hidden style={{ left: pc((PAD.left + c) / SIZE.w), width: pc(1 / SIZE.w), top: pc((PAD.top + ROWS * CELL_H) / SIZE.h) }}>{k.name}</span>
      ))}
      <div role="group" aria-label={`The building as ${person(who).name} sees it. Use the arrow keys.`} onKeyDown={keys}>
        {windows.map((w, i) => {
          const r = Math.floor(i / COLS), c = i % COLS;
          const place: CSSProperties = {
            left: pc((PAD.left + c + HOLE.x0) / SIZE.w), width: pc((HOLE.x1 - HOLE.x0) / SIZE.w),
            top: pc((PAD.top + r * CELL_H + (CELL_H - HOLE.y1)) / SIZE.h), height: pc((HOLE.y1 - HOLE.y0) / SIZE.h),
          };
          return (
            <button key={i} type="button" className={styles.window} style={place} tabIndex={i === Math.max(0, chosen) ? 0 : -1} aria-pressed={i === chosen}
              aria-label={`Flat ${FLATS[r]}, ${KINDS[c].name}. ${windowText(who, FLATS[r], KINDS[c].id, w)}`} onClick={() => choose(i)}>
              {w.wrong && <span className={styles.tag} aria-hidden>{w.changes.length ? "edit" : `+${w.extra || 1}`}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
