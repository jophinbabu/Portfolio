import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/overpass";
import Stand from "@/app/demos/one-late-plane/Stand";
import Trial from "@/app/demos/one-late-plane/Trial";
import { emptyReport, runEvenings } from "@/app/demos/one-late-plane/lib/evening.ts";
import { BUS, CHANGE, GAP, NOTICE } from "@/app/demos/one-late-plane/lib/plan.ts";
import styles from "@/app/demos/one-late-plane/stand.module.css";

const title = "One late plane, and the next ones have nowhere to park";
const description = "One plane leaves late and keeps its stand, and the next ones have nowhere to park. See it coming, compare the stand changes, approve one. A demo by Jophin Babu.";
const COUNT = 200;

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/play/one-late-plane" },
  openGraph: { title, description, url: "/play/one-late-plane", siteName: "Jophin Babu", type: "website", images: ["/play/one-late-plane.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/one-late-plane.jpg"] },
};

const CALL = `curl -X POST https://jophinbabu.in/play/one-late-plane/plan \\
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
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The airport, the flights and the delays are invented.</p>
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
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>This is not the system of a real airport. The ten stands are my own small one.</li>
            <li>The {GAP} minutes between planes and the cost of a bus or a new stand are my guesses. In a real tool, the operations team would set them.</li>
            <li>Real stands have more rules: airlines, border control, towing, wing limits between neighbours. Those are not in here.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, Node.js, React and three.js by Jophin Babu, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
