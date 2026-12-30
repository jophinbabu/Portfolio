import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/encode-sans/wdth.css";
import Cover from "@/app/demos/ask-every-flight/Cover";
import Rule from "@/app/demos/ask-every-flight/Rule";
import Stage from "@/app/demos/ask-every-flight/Stage";
import styles from "@/app/demos/ask-every-flight/gate.module.css";

const title = "Ask every flight, a release check that an average cannot fool";
const description = "The release is green, but one flight cannot check in. See why the average misses it, and take a small pipeline check that asks every flight. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/play/ask-every-flight" },
  openGraph: { title, description, url: "/play/ask-every-flight", siteName: "Jophin Babu", type: "website", images: ["/play/ask-every-flight.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/ask-every-flight.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The flights, the passengers and the fault are invented.</p>
      <Stage />
      <Cover />
      <Rule />
      <section className={styles.why} aria-labelledby="why">
        <h2 id="why">Why one flight can hide</h2>
        <div>
          <p>The day on this page has 143 flights, about as many as a mid-sized airline. So one flight is only 0.7% of the day. A limit of 99% leaves room for 1%.</p>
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
            <li>This is not the check-in system of a real airline.</li>
            <li>Everybody checks in online, evenly over the day, and 0.2% fail on a normal day. Real days have peaks, and fewer people check in online, so a real test sees less than this one.</li>
            <li>A test check-in needs a test booking or a dry run in the check-in system. It only finds faults on the path that it walks, so keep the check on real passengers too.</li>
            <li>The Python file has not run in a real airline pipeline.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React and Python by Jophin Babu, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
