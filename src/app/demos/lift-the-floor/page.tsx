import type { Metadata } from "next";
import "@fontsource/b612/400.css";
import "@fontsource/b612/700.css";
import Floor from "./Floor";
import Trial from "./Trial";
import { NIGHTS, emptyReport, runNights } from "./lib/trial.ts";
import styles from "./lift.module.css";

const title = "Lift the floor, a concept for Emirates Group IT";
const description = "An airport IT desk at 3 am. The calls sound like different problems, and one box under the floor is broken. Find it from the calls alone. A concept demo by Jophin Babu.";
const JOB = "https://www.linkedin.com/jobs/view/4503583240/";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/lift-the-floor" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/lift-the-floor", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  // The same 1,000 nights for everyone, until the visitor plays new ones.
  const first = { ask: runNights(emptyReport(), 1, NIGHTS, true, 0), listen: runNights(emptyReport(), 1, NIGHTS, false, 0) };
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Emirates Group IT. This is not an official Emirates page. The airport, the calls and the faults are invented.</p>
      <Floor />
      <Trial first={first} />
      <section className={styles.how} aria-labelledby="how">
        <h2 id="how">How it decides</h2>
        <div>
          <p>There is a map of what each thing on the floor needs: 74 devices and the 12 boxes they hang on. Every box is one possible story. A call makes some stories more likely and others less likely.</p>
          <p>Silence counts too. If the print server were down, more printers would call. After a few quiet minutes, that story gets weaker.</p>
          <p>Then it looks at every question the caller could answer from where they stand, and picks the one that removes the most doubt.</p>
          <p>It is plain probability, not an AI model. So it gives the same answer every time, and you can always see why.</p>
        </div>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>Automatic tests play thousands of nights, with and without mistakes in the map.</li>
            <li>The messages use only what the calls and answers say. Another test checks that.</li>
            <li>Your job page describes a team that works day and night, solves incidents on the first call where possible, and keeps callers informed. That is why I chose this problem.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>I do not know your systems or your tools, and I do not say that you have this problem. The map is my own guess at a small airport.</li>
            <li>The 1,000 nights come from the same rules that the search uses. Real calls are messier, so real numbers would be lower.</li>
            <li>In a real desk, the map would come from your service tool. In ServiceNow it is called the CMDB. I know that from its documentation. I have not used ServiceNow at work.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made for your <a href={JOB} target="_blank" rel="noopener noreferrer">IT Operations &amp; Support Technician</a> role with TypeScript, React and three.js, together with Claude Code. I did on-site IT support in a hospital: Windows, printers, network, user accounts.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
