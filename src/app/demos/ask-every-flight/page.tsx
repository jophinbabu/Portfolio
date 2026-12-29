import type { Metadata } from "next";
import "@fontsource-variable/encode-sans/wdth.css";
import Cover from "./Cover";
import Rule from "./Rule";
import Stage from "./Stage";
import styles from "./gate.module.css";

const title = "Ask every flight, a concept for Gulf Air";
const description = "The release is green, but one flight cannot check in. See why the average misses it, and take a small pipeline check that asks every flight. A concept demo by Jophin Babu.";
const JOB = "https://gulfairgroup.sniperhire.net/vacancy/176870";
const TOTALS = "https://www.air-journal.fr/en/2026-02-04-gulf-air-in-2025-a-strong-year-a-new-order-for-787s-and-starlink-wi-fi-across-the-entire-fleet-5284394.html";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/demos/ask-every-flight" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/ask-every-flight", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Gulf Air. This is not an official Gulf Air page. The flights, the passengers and the fault are invented.</p>
      <Stage />
      <Cover />
      <Rule />
      <section className={styles.why} aria-labelledby="why">
        <h2 id="why">Why one flight can hide</h2>
        <div>
          <p>In 2025 Gulf Air carried <a href={TOTALS} target="_blank" rel="noopener noreferrer">6,647,879 passengers on 52,099 flights</a>. That is about 143 flights a day, so one flight is only 0.7% of the day. A limit of 99% leaves room for 1%.</p>
          <p>The same thing happens in much bigger systems. Before the Google Cloud outage of 12 June 2025, the change passed a slow, region by region rollout. Google wrote later that <a href="https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW" target="_blank" rel="noopener noreferrer">the code that failed was never used during it</a>.</p>
          <p>The usual examples look at one average. In the <a href="https://argo-rollouts.readthedocs.io/en/stable/features/analysis" target="_blank" rel="noopener noreferrer">Argo Rollouts guide</a>, the first one goes on when 95% of requests work. The guide does not say how many requests you need before that number means something.</p>
        </div>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>A release where no more than 1% fail is stopped by bad luck in fewer than 1 of 100 cases, for all 143 flights together, however often you look. I calculated it exactly for the first 3,000 check-ins of a flight.</li>
            <li>The Python file and this page gave the same answer in 20,000 random cases.</li>
            <li>The rule is a standard sequential test from statistics. No AI model is asked, and the same counts always give the same answer.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>I do not know your systems, and I do not say that you have this problem.</li>
            <li>Everybody checks in online, evenly over the day, and 0.2% fail on a normal day. Real days have peaks, and fewer people check in online, so a real test sees less than this one.</li>
            <li>A test check-in needs a test booking or a dry run in your check-in system. It only finds faults on the path that it walks, so keep the check on real passengers too.</li>
            <li>The Python file has not run in a real airline pipeline.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made for your <a href={JOB} target="_blank" rel="noopener noreferrer">Analyst, Platform Engineering</a> role (GF2189) with TypeScript, React and Python, together with Claude Code.</span>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in/#contact">Write to me</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
