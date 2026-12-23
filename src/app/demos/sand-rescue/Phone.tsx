"use client";

import { Minus, Plus, SignalHigh, SignalZero } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import DuneMap, { type Flag } from "./DuneMap";
import { PROBLEMS, clock, etaMinutes, formatLatLng, myJob, smsText, toLatLng, type Action, type Job, type LatLng, type Point, type ProblemId, type State } from "./lib/rescue.ts";
import styles from "./rescue.module.css";

const CARS = ["Toyota Land Cruiser", "Toyota Prado", "Nissan Patrol", "Jeep Wrangler", "Ford Raptor", "Mitsubishi Pajero", "Another 4x4"];

export default function Phone({ state, act }: { state: State; act: (a: Action) => void }) {
  const [problem, setProblem] = useState<ProblemId | null>(null);
  const [car, setCar] = useState(CARS[1]);
  const [people, setPeople] = useState(2);
  const [at, setAt] = useState<Point>({ x: 7.6, y: 4.4 });
  const [real, setReal] = useState<LatLng | null>(null);
  const [gps, setGps] = useState("");

  const job = state.saved ?? myJob(state);
  const position = real ?? toLatLng(at);

  // Every step of the app starts at the top of the screen.
  const app = useRef<HTMLDivElement>(null);
  const step = job ? job.status : problem;
  useEffect(() => {
    if (app.current) app.current.scrollTop = 0;
  }, [step]);

  const findMe = () => {
    if (!navigator.geolocation) return setGps("This browser cannot share a position.");
    setGps("Finding you");
    navigator.geolocation.getCurrentPosition(
      (p) => { setReal({ lat: p.coords.latitude, lng: p.coords.longitude }); setGps(`Your real position, within ${Math.round(p.coords.accuracy)} m`); },
      () => setGps("Position not shared. The sample position is used."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };
  const restart = () => { act({ type: "again" }); setProblem(null); setReal(null); setGps(""); };

  return (
    <section className={styles.phoneSide} aria-label="Driver's phone">
      <h2 className={styles.caption}>Driver&apos;s phone <small>iPhone and Android</small></h2>
      <div className={styles.phone}>
        <div className={styles.status}>
          <span>{clock(state.minute)}</span>
          <span data-off={!state.signal}>{state.signal ? <SignalHigh size={18} aria-hidden /> : <SignalZero size={18} aria-hidden />}{state.signal ? "Signal" : "No signal"}</span>
        </div>
        <div className={styles.app} ref={app}>
          {job ? (
            <Waiting job={job} state={state} onOut={() => act({ type: "out", jobId: job.id })} onAgain={restart} />
          ) : !problem ? (
            <>
              <h3>What happened?</h3>
              <ul className={styles.choices}>
                {(Object.keys(PROBLEMS) as ProblemId[]).map((id) => (
                  <li key={id}><button type="button" onClick={() => setProblem(id)}>{PROBLEMS[id].name}</button></li>
                ))}
              </ul>
              <div className={styles.hurt}>
                <p><b>Is anyone hurt?</b> Call first. Do not wait for a crew.</p>
                <a href="tel:998">Ambulance 998</a>
                <a href="tel:995">Search and rescue 995</a>
              </div>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); act({ type: "ask", draft: { problem, car, people, at, position } }); }}>
              <button type="button" className={styles.back} onClick={() => setProblem(null)}>Back</button>
              <h3>{PROBLEMS[problem].name}</h3>
              <DuneMap ratio={1.35} span={4.6} centre={at} flags={[{ id: "me", at, label: "You", kind: "driver" }]} label="Your position in the dunes" onPick={(p) => { setAt(p); setReal(null); setGps(""); }} />
              <p className={styles.where}><b>{formatLatLng(position)}</b> {gps || "Tap the map to move your car."}</p>
              {!real && <button type="button" className={styles.link} onClick={findMe}>Use my real position</button>}
              <label className={styles.field}>Your car
                <select value={car} onChange={(e) => setCar(e.target.value)}>{CARS.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <div className={styles.field} role="group" aria-label="People in the car">People in the car
                <span className={styles.stepper}>
                  <button type="button" aria-label="One person less" disabled={people <= 1} onClick={() => setPeople(people - 1)}><Minus size={18} aria-hidden /></button>
                  <output>{people}</output>
                  <button type="button" aria-label="One person more" disabled={people >= 8} onClick={() => setPeople(people + 1)}><Plus size={18} aria-hidden /></button>
                </span>
              </div>
              <button type="submit" className={styles.ask}>Ask for rescue</button>
            </form>
          )}
        </div>
      </div>
      <button type="button" className={styles.signal} aria-pressed={!state.signal} onClick={() => act({ type: "signal", on: !state.signal })}>
        {state.signal ? "Try it with no signal" : "Turn the signal back on"}
      </button>
    </section>
  );
}

function Waiting({ job, state, onOut, onAgain }: { job: Job; state: State; onOut: () => void; onAgain: () => void }) {
  const [ticked, setTicked] = useState<number[]>([]);
  const crew = state.crews.find((c) => c.id === job.crewId);
  const saved = state.saved?.id === job.id;
  const flags: Flag[] = [{ id: "me", at: job.at, label: "You", kind: "driver" }];
  if (crew && job.status === "coming") flags.push({ id: crew.id, at: crew.at, label: crew.name, kind: "crew" });
  const eta = crew ? etaMinutes(crew, job.at) : 0;

  if (job.status === "done")
    return (
      <div className={styles.done}>
        <h3>You are out</h3>
        <p>{crew?.name} reached you {Math.max(1, Math.round(job.arrivedAt! - job.askedAt))} minutes after you asked. Pump the tyres up before you drive on the road.</p>
        <button type="button" className={styles.ask} onClick={onAgain}>Start again</button>
      </div>
    );

  return (
    <>
      <h3>
        {saved ? "Saved on this phone" : job.status === "new" ? "Request sent" : job.status === "here" ? `${crew!.name} is with you` : `${crew!.name} is ${eta} min away`}
      </h3>
      <p className={styles.say}>
        {saved
          ? "It goes out by itself when there is signal. A text message sometimes gets through sooner."
          : job.status === "new"
            ? "The control room is choosing a crew."
            : job.status === "here"
              ? "Stand clear of the winch rope while they pull."
              : `${crew!.car} with ${crew!.kit.join(", ")}.`}
      </p>
      {saved && <a className={styles.ask} href={`sms:?&body=${encodeURIComponent(smsText(job))}`}>Send as a text message</a>}
      {job.status === "here" && <button type="button" className={styles.ask} onClick={onOut}>The car is out</button>}
      <DuneMap ratio={1.35} span={job.status === "coming" ? Math.max(4.6, Math.abs(crew!.at.x - job.at.x) * 2.7, Math.abs(crew!.at.y - job.at.y) * 3.4) : 4.6} centre={job.at} flags={flags} routes={job.status === "coming" ? [[crew!.at, job.at]] : []} label={crew ? `${crew.name} on the way to you` : "Your position in the dunes"} />
      <p className={styles.where}><b>{formatLatLng(job.position)}</b></p>
      {job.status !== "here" && (
        <fieldset className={styles.steps}>
          <legend>While you wait</legend>
          {PROBLEMS[job.problem].steps.map((s, i) => (
            <label key={s}><input type="checkbox" checked={ticked.includes(i)} onChange={() => setTicked((t) => (t.includes(i) ? t.filter((n) => n !== i) : [...t, i]))} />{s}</label>
          ))}
        </fieldset>
      )}
    </>
  );
}
