import type { Metadata } from "next";
import "@fontsource-variable/overpass";
import Stand from "./Stand";
import Trial from "./Trial";
import { emptyReport, runEvenings } from "./lib/evening.ts";
import { BUS, CHANGE, GAP, NOTICE } from "./lib/plan.ts";
import styles from "./stand.module.css";

const title = "One late plane, a concept for Dubai Airports";
const description = "One plane leaves late and keeps its stand, and the next ones have nowhere to park. See it coming, compare the stand changes, approve one. A concept demo by Jophin Babu.";
const JOB = "https://careers.dubaiairports.ae/en/search-and-apply/job-details/26000491/";
const COUNT = 200;

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/demos/one-late-plane" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/one-late-plane", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

const CALL = `curl -X POST https://jophinbabu.in/demos/one-late-plane/plan \\
  -H "content-type: application/json" \\
  -d '{"flights": [
    {"id": 868, "size": 2, "stand": 1, "arr": 0,
     "dep": 90, "people": 480},
    {"id": 772, "size": 1, "stand": 1, "arr": 110,
     "dep": 200, "people": 290}],
   "late": {"868": 70}}'`;

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Dubai Airports. This is not an official Dubai Airports page. The airport, the flights and the delays are invented.</p>
      <Stand />
      <Trial first={runEvenings(emptyReport(), 1, COUNT)} count={COUNT} />
      <section className={styles.how} aria-labelledby="how">
        <h2 id="how">How it decides</h2>
        <div>
          <p>It plays the evening forward and finds the first plane that would have to wait. That plane can wait, it can go to another stand, or the plane in its way can go. Each answer gives a new evening, and the planner asks again, up to three changes deep.</p>
          <p>Then it counts minutes. A minute of waiting costs every passenger one minute, and so does a late departure caused by it. A new stand costs each passenger {CHANGE} minutes, and a bus {BUS}.</p>
          <p>It never moves a plane that is already parked, or one that lands within {NOTICE} minutes. It never puts a plane on a stand that is too small.</p>
          <p>It is a plain search, not an AI model. The same evening gives the same plans, and nothing changes until a person approves it.</p>
        </div>
      </section>
      <section className={styles.api} aria-labelledby="api">
        <div>
          <h2 id="api">The same planner as a REST service</h2>
          <p>Another system can send the flights and get the plans back as JSON. Wrong input gets a clear answer about what to fix.</p>
        </div>
        <pre tabIndex={0}><code>{CALL}</code></pre>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>Automatic tests play hundreds of evenings. No two planes ever share a stand, and no plane goes to a stand that is too small.</li>
            <li>On smaller evenings, another test tries every change of one or two planes and finds nothing better than the planner did.</li>
            <li>Your job page asks for software, APIs and integrations that support airport and airfield operations. That is why I chose this problem.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>I do not know your systems, and I do not say that you have this problem. The ten stands are my own small airport.</li>
            <li>The {GAP} minutes between planes and the cost of a bus or a new stand are my guesses. In a real tool, the operations team would set them.</li>
            <li>Real stands have more rules: airlines, border control, towing, wing limits between neighbours. Those are not in here.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made for your <a href={JOB} target="_blank" rel="noopener noreferrer">Software Engineer, Digital Products Development</a> role with TypeScript, Node.js, React and three.js, together with Claude Code. At work I built two hospital apps that are live today.</span>
          <a href="https://jophinbabu.in">Contact me and see more of my work at jophinbabu.in</a>
        </p>
      </section>
    </main>
  );
}
