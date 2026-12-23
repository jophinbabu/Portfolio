"use client";

import DuneMap, { type Flag } from "./DuneMap";
import { PROBLEMS, clock, etaMinutes, formatLatLng, jobOf, rankCrews, type Action, type Job, type State } from "./lib/rescue.ts";
import styles from "./rescue.module.css";


export default function ControlRoom({ state, act }: { state: State; act: (a: Action) => void }) {
  const open = state.jobs.filter((j) => j.status !== "done");
  const order = { new: 0, coming: 1, here: 2, done: 3 };
  const jobs = [...state.jobs].sort((a, b) => order[a.status] - order[b.status] || b.id - a.id);
  const flags: Flag[] = [
    ...state.crews.map((c): Flag => ({ id: c.id, at: c.at, label: c.name, kind: jobOf(state, c.id) ? "crew" : "idle" })),
    ...open.map((j): Flag => ({ id: `j${j.id}`, at: j.at, label: j.car, kind: "driver" })),
  ].filter((f) => !(f.kind === "crew" && open.some((j) => j.crewId === f.id && j.status === "here")));
  const routes = open.filter((j) => j.status === "coming").map((j): [Job["at"], Job["at"]] => [state.crews.find((c) => c.id === j.crewId)!.at, j.at]);

  return (
    <section className={styles.roomSide} aria-label="Control room">
      <h2 className={styles.caption}>Control room <small>Windows desktop</small></h2>
      <div className={styles.room}>
        <div className={styles.roomBar}>
          <b>{open.length === 0 ? "No open jobs" : `${open.length} open ${open.length === 1 ? "job" : "jobs"}`}</b>
          <span>{state.crews.filter((c) => !jobOf(state, c.id)).length} of {state.crews.length} crews free</span>
          <time>{clock(state.minute)}</time>
        </div>
        <DuneMap ratio={1.9} flags={flags} routes={routes} label="All cars and crews on the desert map" />
        <ul className={styles.jobs}>
          {jobs.map((j) => <JobRow key={j.id} job={j} state={state} onSend={(crewId) => act({ type: "send", jobId: j.id, crewId })} />)}
        </ul>
        <table className={styles.crews}>
          <caption>Crews</caption>
          <tbody>
            {state.crews.map((c) => {
              const job = jobOf(state, c.id);
              return (
                <tr key={c.id}>
                  <th scope="row">{c.name} <small>{c.car}</small></th>
                  <td>{c.kit.join(", ")}</td>
                  <td>{!job ? "Free" : job.status === "here" ? `With the ${job.car}` : `${etaMinutes(c, job.at)} min from the ${job.car}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function JobRow({ job: j, state, onSend }: { job: Job; state: State; onSend: (crewId: string) => void }) {
  const crew = state.crews.find((c) => c.id === j.crewId);
  const choices = j.status === "new" ? rankCrews(state, j) : [];
  return (
    <li className={styles.job} data-status={j.status}>
      <div className={styles.jobWhat}>
        <h3>{PROBLEMS[j.problem].name}</h3>
        <p>{j.car}, {j.people} {j.people === 1 ? "person" : "people"}</p>
        <p className={styles.coords}>{formatLatLng(j.position)}</p>
      </div>
      {j.status === "new" ? (
        <div className={styles.send}>
          <p>Needs {PROBLEMS[j.problem].needs.join(" and ")}. Asked at {clock(j.askedAt)}.</p>
          {choices.map(({ crew: c, eta, missing }, i) => (
            <button key={c.id} type="button" data-best={i === 0} onClick={() => onSend(c.id)}>
              <b>Send {c.name}</b> <span>{eta} min, {missing.length ? `no ${missing.join(" or ")}` : "has everything"}</span>
            </button>
          ))}
          {choices.length === 0 && <p>Every crew is busy. The first free crew will show here.</p>}
        </div>
      ) : (
        <p className={styles.progress}>
          {j.status === "coming" && <><b>{etaMinutes(crew!, j.at)} min</b> {crew!.name} is on the way</>}
          {j.status === "here" && <><b>On site</b> {crew!.name} arrived at {clock(j.arrivedAt!)}</>}
          {j.status === "done" && <><b>Closed</b> Car out at {clock(j.doneAt!)}</>}
        </p>
      )}
    </li>
  );
}
