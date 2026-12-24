import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource/covered-by-your-grace";
import Lab from "./Lab";
import styles from "./wet.module.css";

const title = "Wet hours, a concept for Saniservice";
const description = "The wettest place in a room is not always the one that grows mold. Four lab dishes grow what a summer of sensor readings would grow, a messy export gets repaired line by line, and the numbers in an AI-written report are checked. A concept demo by Jophin Babu.";
const NOTE = "https://indoorsciences.ae/research/the-control-volume/";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/wet-hours" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/wet-hours", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Saniservice. This is not an official Saniservice page and not an inspection.</p>
      <Lab />
      <section className={styles.about} aria-labelledby="about">
        <div>
          <h2 id="about">Why I built this one</h2>
          <p>Your <a href={NOTE} target="_blank" rel="noopener noreferrer">Research Note 01</a> shows why a cold duct gets wet, and says openly that it leaves out time and material. This page adds those two.</p>
          <p>It uses the same formulas and gives the same results for all eight worked examples in your note. Time and material come from the mold index of ASHRAE Standard 160, which is the model of the Finnish research center VTT.</p>
        </div>
        <div>
          <h2>In Python too</h2>
          <p>The calculation is also <a href="/demos/wet-hours/wet_hours.py" download>one Python file</a> that needs no other packages. It runs on a Linux server from the command line and gives the same numbers as this page.</p>
          <pre tabIndex={0}><code>python wet_hours.py readings.csv &quot;Duct C=metal&quot;</code></pre>
        </div>
        <div>
          <h2>What it does not do</h2>
          <p>The dishes are drawings of the mold index, not cultures. The index is a model with an error of about half a step, and real mold also depends on dirt, spores and air. A sample and a microscope decide.</p>
          <p>It uses fixed rules and no language model, so the same file always gives the same answer. I built the page with Claude Code.</p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js, WebGL and Python by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
