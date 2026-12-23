"use client";

import { useCallback, useEffect, useRef } from "react";
import { sew, wrap, type Stitch } from "./lib/stitch";
import styles from "./threads.module.css";

const TONES = { gold: ["#ffc93f", "#c98a12"], white: ["#ffffff", "#b4c3e4"] } as const;
type Tone = keyof typeof TONES;
type Cloth = { stitches: Stitch[]; w: number; h: number; base: number; tone: Tone; gap: number };
const DETAIL = 3;

async function weave(text: string, tone: Tone, size: number, width: number): Promise<Cloth> {
  const font = `${size > 60 ? 700 : 600} ${size}px "Fredoka Variable", system-ui, sans-serif`;
  await document.fonts.load(font, text).catch(() => undefined);
  const c = document.createElement("canvas"), ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.font = font;
  const lines = wrap(text.split(" "), (t) => ctx.measureText(t).width, width - 8);
  const high = Math.ceil(size * 1.3), gap = size > 60 ? 2.3 : 1.5;
  const stitches: Stitch[] = [];
  let w = 0;
  lines.forEach((line, i) => {
    ctx.font = font;
    const wide = Math.ceil(ctx.measureText(line).width) + 8;
    c.width = wide * DETAIL; c.height = high * DETAIL;
    ctx.scale(DETAIL, DETAIL); ctx.font = font; ctx.fillText(line, 3, size);
    const alpha = ctx.getImageData(0, 0, c.width, c.height).data;
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < wide && y < high && alpha[(Math.floor(y * DETAIL) * c.width + Math.floor(x * DETAIL)) * 4 + 3] > 110;
    for (const [a, b, d, e] of sew(inside, wide, high, { gap, length: size > 60 ? 13 : 7, angle: 62 })) stitches.push([a, b + i * high, d, e + i * high]);
    w = Math.max(w, wide);
  });
  return { stitches, w, h: high * lines.length, base: high * (lines.length - 1) + size * 0.72, tone, gap };
}

/** Words sewn on the cloth. When the words change, the old stitches come out one by one and the new ones go in. */
export default function Stitched({ text, tone, size, enter = false, room, tail, onSettle }: { text: string; tone: Tone; size: number; enter?: boolean; room?: number; tail?: string; onSettle?: () => void }) {
  const box = useRef<HTMLSpanElement>(null), canvas = useRef<HTMLCanvasElement>(null), end = useRef<HTMLElement>(null);
  const now = useRef<{ cloth: Cloth; text: string } | null>(null);
  const settle = useRef(onSettle);
  useEffect(() => { settle.current = onSettle; }, [onSettle]);

  const paint = useCallback((cloth: Cloth, count: number) => {
    const el = canvas.current;
    if (!el) return;
    const wide = Math.max(cloth.w, box.current?.clientWidth ?? 0), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.round(wide * dpr) || el.height !== Math.round((cloth.h + 4) * dpr)) {
      el.width = Math.round(wide * dpr); el.height = Math.round((cloth.h + 4) * dpr);
      el.style.width = `${wide}px`; el.style.height = `${cloth.h + 4}px`;
    }
    const ctx = el.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, wide, cloth.h + 4); ctx.lineCap = "round";
    const [light, dark] = TONES[cloth.tone], list = cloth.stitches, n = Math.min(count, list.length);
    const all = (colour: string, width: number, x: number, y: number) => {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath();
      for (let i = 0; i < n; i++) { const s = list[i]; ctx.moveTo(s[0] + x, s[1] + y); ctx.lineTo(s[2] + x, s[3] + y); }
      ctx.stroke();
    };
    all("rgb(8 20 60 / .42)", cloth.gap * 1.15, 0.8, 1.4);
    for (let i = 0; i < n; i++) {
      const s = list[i];
      ctx.strokeStyle = dark; ctx.lineWidth = cloth.gap * 1.05; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
      ctx.strokeStyle = light; ctx.lineWidth = cloth.gap * 0.72; ctx.beginPath(); ctx.moveTo(s[0] - 0.15, s[1] - 0.15); ctx.lineTo(s[2] - 0.15, s[3] - 0.15); ctx.stroke();
    }
    if (n > 0 && n < list.length) {
      // The free end of the thread, still in the hand.
      const s = list[n - 1], span = wide - s[2];
      ctx.strokeStyle = light; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[2], s[3]);
      ctx.bezierCurveTo(s[2] + span * 0.3, cloth.base + 16, s[2] + span * 0.6, cloth.base - 14, wide, cloth.base); ctx.stroke();
    }
    if (end.current) {
      const right = Math.max(0, ...list.filter((s) => s[1] > cloth.h - size * 1.3).map((s) => Math.max(s[0], s[2])));
      end.current.style.left = `${right}px`; end.current.style.top = `${cloth.base}px`;
    }
  }, [size]);

  useEffect(() => {
    let live = true, frame = 0;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = (cloth: Cloth, from: number, to: number, ms: number) => new Promise<void>((done) => {
      const t0 = performance.now();
      const step = (t: number) => {
        if (!live) return done();
        const p = Math.min(1, (t - t0) / ms), eased = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
        paint(cloth, Math.round((from + (to - from) * eased) * cloth.stitches.length));
        if (p < 1) frame = requestAnimationFrame(step); else done();
      };
      frame = requestAnimationFrame(step);
    });
    const width = () => room ?? box.current?.clientWidth ?? 300;
    (async () => {
      const next = await weave(text, tone, size, width());
      if (!live) return;
      const before = now.current;
      now.current = { cloth: next, text };
      if (!calm && before && before.text !== text) {
        await play(before.cloth, 1, 0, 750);
        if (live) await play(next, 0, 1, 750);
      } else if (!calm && !before && enter) await play(next, 0, 1, 1700);
      else paint(next, next.stitches.length);
      if (live) settle.current?.();
    })();
    let last = width();
    const watch = new ResizeObserver(() => {
      if (Math.abs(width() - last) < 1) return;
      last = width();
      weave(text, tone, size, last).then((cloth) => { if (!live) return; cancelAnimationFrame(frame); now.current = { cloth, text }; paint(cloth, cloth.stitches.length); settle.current?.(); });
    });
    if (box.current) watch.observe(box.current);
    return () => { live = false; cancelAnimationFrame(frame); watch.disconnect(); };
  }, [text, tone, size, enter, room, paint]);

  return (
    <span ref={box} className={styles.stitched} style={{ minHeight: size * 1.3 + 4 }}>
      <span className={styles.hidden}>{text}</span>
      <canvas ref={canvas} aria-hidden="true" />
      {tail && <i ref={end} data-tail={tail} />}
    </span>
  );
}
