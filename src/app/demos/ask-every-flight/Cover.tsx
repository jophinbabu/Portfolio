"use client";
import { useState } from "react";
import { minutesFor, seen, span, tried } from "./lib/cover.ts";
import { FLIGHTS, PEOPLE, TESTS } from "./lib/day.ts";
import styles from "./gate.module.css";

const STEPS = [5, 10, 15, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 1080, 1440];
const nice = (n: number) => Math.round(n).toLocaleString("en-US");

export default function Cover() {
  const [people, setPeople] = useState(String(PEOPLE)), [flights, setFlights] = useState(String(FLIGHTS));
  const [share, setShare] = useState(5), [step, setStep] = useState(3);
  const p = Number(people), f = Number(flights);
  const problem = !Number.isInteger(p) || p < 1 || p > 5_000_000 ? "Check-ins a day must be a whole number from 1 to 5,000,000."
    : !Number.isInteger(f) || f < 1 || f > 400 ? "Flights a day must be a whole number from 1 to 400." : null;
  const plan = { people: p, flights: f, share: share / 100, minutes: STEPS[step] };
  const s = problem ? null : seen(plan, TESTS), n = problem ? 0 : tried(plan);
  const some = s ? s.met - s.enough : 0;

  return (
    <section className={styles.cover} aria-labelledby="cover">
      <div className={styles.ask}>
        <h2 id="cover">How many flights has your test met?</h2>
        <p>A small test is safe because few people get it. For the same reason, most flights are not in it. Put in your own numbers.</p>
        <div className={styles.fields}>
          <label>Online check-ins a day<input inputMode="numeric" value={people} onChange={(e) => setPeople(e.target.value.replace(/[,\s]/g, ""))} aria-invalid={!!problem?.startsWith("Check")} /></label>
          <label>Flights a day<input inputMode="numeric" value={flights} onChange={(e) => setFlights(e.target.value.replace(/[,\s]/g, ""))} aria-invalid={!!problem?.startsWith("Flights")} /></label>
          <label className={styles.wide}><span>Share of people in the test: <b>{share}%</b></span>
            <input type="range" min={1} max={50} value={share} onChange={(e) => setShare(Number(e.target.value))} /></label>
          <label className={styles.wide}><span>Length of the test: <b>{span(STEPS[step])}</b></span>
            <input type="range" min={0} max={STEPS.length - 1} value={step} aria-valuetext={span(STEPS[step])} onChange={(e) => setStep(Number(e.target.value))} /></label>
        </div>
      </div>
      {s ? (
        <div className={styles.answer}>
          <p className={styles.big} role="status">{nice(n)} {Math.round(n) === 1 ? "person tries" : "people try"} it. {s.never === 0 ? `They come from all ${f} flights.` : `${s.never === f ? "Probably none" : `About ${s.never}`} of ${f} flights ${s.never === f ? "are met" : "go live without a single try"}.`}</p>
          <div className={styles.planes} aria-hidden="true">
            {Array.from({ length: f }, (_, i) => <i key={i} data-is={i < s.enough ? "enough" : i < s.met ? "met" : "never"} />)}
          </div>
          <ul className={styles.count}>
            <li><i data-is="enough" />{s.enough} with {TESTS} or more tries, enough to decide</li>
            <li><i data-is="met" />{some} with 1 to {TESTS - 1} tries</li>
            <li><i data-is="never" />{s.never} never met</li>
          </ul>
          <p>With {share}% of the people, it takes about {span(minutesFor(plan, TESTS))} until 95 of 100 flights have enough tries. With {TESTS} test check-ins on each flight, {nice(f * TESTS)} requests are enough to judge them all.</p>
        </div>
      ) : <p className={styles.problem} role="alert">{problem}</p>}
    </section>
  );
}
