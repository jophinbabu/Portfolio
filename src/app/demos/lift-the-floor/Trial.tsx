"use client";
import { useEffect, useRef, useState } from "react";
import { LIMIT, NIGHTS, emptyReport, runNights } from "./lib/trial.ts";
import type { Report } from "./lib/trial.ts";
import styles from "./lift.module.css";

const W = 640, H = 300, L = 54, B = 34, T = 14, R = 12;
const x = (n: number) => L + ((n - 1) / (LIMIT - 1)) * (W - L - R), y = (share: number) => T + (1 - share) * (H - T - B);
const path = (r: Report) => r.sure.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(v / Math.max(1, r.nights)).toFixed(1)}`).join("");
const share = (r: Report, n: number) => Math.round((r.sure[n - 1] / Math.max(1, r.nights)) * 100);

export default function Trial({ first }: { first: { ask: Report; listen: Report } }) {
  const [wrong, setWrong] = useState(false);
  const [ask, setAsk] = useState(first.ask), [listen, setListen] = useState(first.listen);
  const [at, setAt] = useState(3), [busy, setBusy] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  const play = async (from: number, wrongMap: boolean) => {
    const mine = ++run.current;
    setBusy(true); setWrong(wrongMap);
    const a = emptyReport(), b = emptyReport();
    for (let i = 0; i < NIGHTS; i += 50) {
      runNights(a, from + i, 50, true, wrongMap ? 0.1 : 0);
      runNights(b, from + i, 50, false, wrongMap ? 0.1 : 0);
      if (mine !== run.current) return;
      setAsk({ ...a }); setListen({ ...b });
      await new Promise((r) => setTimeout(r, 16));
    }
    setBusy(false);
  };
  const calls = [...ask.callsUntilSure].sort((p, q) => p - q), median = calls[calls.length >> 1] ?? 0;

  return (
    <section className={styles.trial} aria-labelledby="trial">
      <header>
        <h2 id="trial">How often is it right?</h2>
        <p>One lucky night proves nothing. So your browser plays 1,000 nights, each with a random broken box, or none. The calls come in a random order, and some have nothing to do with it.</p>
        <div className={styles.buttons}>
          <button type="button" className={styles.main} disabled={busy} onClick={() => play(1000 + Math.floor(Math.random() * 1e8), wrong)}>{busy ? `Night ${(ask.nights + ask.quiet).toLocaleString("en-US")} of 1,000` : "Play 1,000 new nights"}</button>
          <label className={styles.check}><input type="checkbox" checked={wrong} disabled={busy} onChange={(e) => play(1, e.target.checked)} /> One device in ten is on another cable than the map says</label>
        </div>
      </header>
      <figure className={styles.chart}>
        <figcaption>Nights with the right box named for sure, after each call</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`After 3 calls, the right box was named for sure in ${share(ask, 3)}% of nights with questions, and in ${share(listen, 3)}% without questions.`}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(1, Math.min(LIMIT, Math.round(((((e.clientX - r.left) / r.width) * W - L) / (W - L - R)) * (LIMIT - 1)) + 1))); }}>
          {[0, 0.5, 1].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={styles.grid} /><text x={L - 8} y={y(v) + 5} textAnchor="end">{v * 100}%</text></g>)}
          {[1, 3, 6, 9, 12].map((n) => <text key={n} x={x(n)} y={H - 8} textAnchor="middle">{n === 1 ? "1 call" : n}</text>)}
          <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} className={styles.cross} />
          <path d={path(listen)} className={styles.listen} /><path d={path(ask)} className={styles.asks} />
          <circle cx={x(at)} cy={y(listen.sure[at - 1] / Math.max(1, listen.nights))} r="6" className={styles.listenDot} />
          <circle cx={x(at)} cy={y(ask.sure[at - 1] / Math.max(1, ask.nights))} r="6" className={styles.asksDot} />
        </svg>
        <p className={styles.legend}><span data-line="asks">With one question for each caller: <b>{share(ask, at)}%</b></span><span data-line="listen">Only listening: <b>{share(listen, at)}%</b></span><small>after {at} {at === 1 ? "call" : "calls"}</small></p>
        <label className={styles.slide}>Number of calls<input type="range" min={1} max={LIMIT} value={at} onChange={(e) => setAt(Number(e.target.value))} /></label>
      </figure>
      <dl className={styles.facts}>
        <div><dt>When it said it was sure</dt><dd>It was right on <b>{ask.right.toLocaleString("en-US")}</b> nights and wrong on <b>{ask.wrong}</b>.</dd></div>
        <div><dt>On nights when nothing big was broken</dt><dd>It raised a false alarm on <b>{ask.falseAlarms}</b> of {ask.quiet} nights.</dd></div>
        <div><dt>On a typical night</dt><dd>It was sure after <b>{median} {median === 1 ? "call" : "calls"}</b>.</dd></div>
      </dl>
    </section>
  );
}
