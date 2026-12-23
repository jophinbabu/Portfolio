"use client";

import { useMemo, useState } from "react";
import { DAY, expected, HOUR, invent, learn, readTimes, rings, rules, START, STOPPED, TODAY } from "./lib/silence";
import { count } from "./lib/words";
import styles from "./waiting.module.css";

const two = (n: number) => String(n).padStart(2, "0"), clockOf = (t: number) => { const m = Math.floor(((t % DAY) + DAY) % DAY); return `${two(Math.floor(m / 60))}:${two(m % 60)}`; }, long = (m: number) => { const r = Math.round(m); return r < 60 ? count(r, "minute") : `${count(Math.floor(r / 60), "hour")}${r % 60 ? ` and ${count(r % 60, "minute")}` : ""}`; };
const ALARMS = [0, 1, 3], W = 1000, H = 230, X = (m: number) => (m / DAY) * W;

export default function Silence() {
  const [stop, setStop] = useState(8 * HOUR + 10), [alarms, setAlarms] = useState(0), [own, setOwn] = useState(false), [text, setText] = useState("");
  const mine = useMemo(() => readTimes(text), [text]), enough = mine.length > 50 && mine[mine.length - 1] - mine[0] >= 7 * DAY, real = own && enough;
  // Learning takes a moment, so it only runs again for new times or another number of alarms.
  const data = useMemo(() => { const times = real ? mine : invent(), from = real ? times[0] : START, to = real ? times[times.length - 1] : STOPPED, day = real ? Math.floor(to / DAY) * DAY : TODAY, normal = learn(times, from, to); return { times, normal, day }; }, [real, mine]);
  const rule = useMemo(() => rules(data.times, data.normal, alarms), [data, alarms]);
  const { normal, day } = data, last = day + stop, smart = rings(normal, rule.hourly, last), fixed = rings(normal, rule.fixed, last), stuck = (t: number) => Math.round(expected(normal, last, t)), bars = Array.from({ length: 24 }, (_, h) => expected(normal, day + h * HOUR, day + (h + 1) * HOUR)), top = Math.max(1, ...bars);
  const ways = [{ key: "smart", name: "Counting overdue results", at: smart }, { key: "fixed", name: "One fixed limit", at: fixed }];
  return (
    <section className={styles.silence} id="silence" aria-labelledby="quiet">
      <div className={styles.intro}><h2 id="quiet">Notice the silence before a doctor does</h2><p>A quiet night is normal. A quiet morning is not. Many alarms use one fixed limit for the whole day, so they ring late just when the lab is busy. This one knows how many results should have come by now.</p></div>
      <div className={styles.watch}>
        <div className={styles.set}>
          <label htmlFor="stop">The connection stops at <output htmlFor="stop">{clockOf(stop)}</output></label>
          <input id="stop" type="range" min={0} max={23 * HOUR + 50} step={10} value={stop} aria-valuetext={clockOf(stop)} onChange={(e) => setStop(Number(e.target.value))} />
          <fieldset><legend>False alarms you accept in {real ? "these weeks" : "four weeks"}</legend>{ALARMS.map((a) => <label key={a}><input type="radio" name="alarms" checked={alarms === a} onChange={() => setAlarms(a)} />{a}</label>)}</fieldset>
        </div>
        <dl className={styles.ways}>{ways.map((w) => <div key={w.key} data-way={w.key}><dt>{w.name}</dt><dd><b>{long(w.at - last)}</b> until it rings, with {count(stuck(w.at), "result")} stuck</dd></div>)}</dl>
        <svg className={styles.chart} viewBox={`0 -26 ${W} ${H + 112}`} role="img" aria-label={`Normal number of results for each hour of the day. The connection stops at ${clockOf(stop)}. ${ways.map((w) => `${w.name} rings after ${long(w.at - last)}`).join(". ")}.`}>
          {bars.map((b, h) => <rect key={h} x={X(h * HOUR) + 2} width={W / 24 - 4} y={H - (b / top) * H} height={(b / top) * H} rx={4} data-gone={(h + 1) * HOUR > stop && h * HOUR < Math.min(DAY, fixed - day) ? "" : undefined} />)}
          <line x1={0} x2={W} y1={H} y2={H} className={styles.floor} />
          {[0, 6, 12, 18].map((h) => <text key={h} x={X(h * HOUR) + 4} y={H + 7} dominantBaseline="hanging">{two(h)}:00</text>)}
          <text x={X(bars.indexOf(top) * HOUR) + W / 48} y={-8} textAnchor="middle">{Math.round(top)} an hour</text>
          {ways.map((w, i) => { const a = X(stop), end = Math.min(W, X(w.at - day)), y = H + 56 + i * 17; return <g key={w.key} data-way={w.key}><line x1={a} x2={end} y1={y} y2={y} /><circle cx={end} cy={y} r={6} /></g>; })}
          <line x1={X(stop)} x2={X(stop)} y1={-2} y2={H + 80} className={styles.cut} />
        </svg>
        <p className={styles.small}>{real ? `Learned from your ${data.times.length.toLocaleString("en")} times.` : `Learned from four invented weeks with ${data.times.length.toLocaleString("en")} results.`} The rule rings when {Math.round(rule.hourly.messages)} results are overdue, or after {long(rule.hourly.minutes)} of silence. The fixed limit is {long(rule.fixed.minutes)}. On the same weeks, {alarms ? `each would have rung at most ${count(alarms, "time")} for nothing.` : "neither would have rung for nothing."}{smart - fixed > 1 && " At this hour the fixed limit is faster. On average over the day it is slower."}</p>
        <details onToggle={(e) => setOwn(e.currentTarget.open)}><summary>Try it with your own times</summary><label htmlFor="times">One line for each message, for example 2026-12-24 07:15, or the MSH lines of a log. At least a week. It stays in this browser tab.</label><textarea id="times" value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false} autoComplete="off" />{text.trim() && !enough && <p>Found {count(mine.length, "time")}. It needs more than 50 over at least seven days.</p>}</details>
      </div>
    </section>
  );
}
