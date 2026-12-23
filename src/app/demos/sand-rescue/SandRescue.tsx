"use client";

import { useEffect, useReducer, useState } from "react";
import ControlRoom from "./ControlRoom";
import Phone from "./Phone";
import { START, myJob, reduce } from "./lib/rescue.ts";
import styles from "./rescue.module.css";

/** One real second is one minute on the demo clock. */
const TICK_MS = 250;

export default function SandRescue() {
  const [state, act] = useReducer(reduce, START);
  const [screen, setScreen] = useState<"phone" | "room">("phone");
  const mine = myJob(state);

  useEffect(() => {
    const t = setInterval(() => !document.hidden && act({ type: "tick", minutes: TICK_MS / 1000 }), TICK_MS);
    return () => clearInterval(t);
  }, []);

  const next = state.saved
    ? "There is no signal, so the request is waiting on the phone. Turn the signal back on."
    : !mine
      ? "Start on the driver's phone. Choose what happened."
      : mine.status === "new"
        ? "The request is in the control room. Send a crew."
        : mine.status === "coming"
          ? "Follow the crew on both screens."
          : mine.status === "here"
            ? "The crew is there. On the phone, tell them when the car is out."
            : "Job closed. Start again, and try it with no signal.";

  return (
    <div className={styles.demo} data-screen={screen} data-clarity-mask="true">
      <p className={styles.next} role="status">{next}</p>
      <div className={styles.switch} role="group" aria-label="Screen">
        <button type="button" aria-pressed={screen === "phone"} onClick={() => setScreen("phone")}>Driver&apos;s phone</button>
        <button type="button" aria-pressed={screen === "room"} onClick={() => setScreen("room")}>Control room{mine?.status === "new" && screen === "phone" && <> <i>1 new</i></>}</button>
      </div>
      <div className={styles.screens}>
        <Phone state={state} act={act} />
        <ControlRoom state={state} act={act} />
      </div>
    </div>
  );
}
