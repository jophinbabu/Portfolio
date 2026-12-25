import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource/covered-by-your-grace";
import Lab from "@/app/demos/wet-hours/Lab";
import styles from "@/app/demos/wet-hours/wet.module.css";

const title = "Wet hours, the wettest place is not the one that grows mold";
const description = "Four lab dishes grow what a summer of sensor readings in a Dubai bedroom would grow. Then a messy export gets repaired line by line. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/wet-hours" },
  openGraph: { title, description, url: "/play/wet-hours", siteName: "Jophin Babu", type: "website", images: ["/play/wet-hours.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/wet-hours.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The readings are invented. This is not an inspection.</p>
      <Lab />
      <section className={styles.about} aria-labelledby="about">
        <div>
          <h2 id="about">What is behind it</h2>
          <p>A cold duct gets wet, but water alone does not make mold. It also needs time, and a material to live on. This page counts all three, hour by hour.</p>
          <p>The formulas for water in the air give the same results as eight worked examples from a published research note. Time and material come from the mold index of ASHRAE Standard 160, which is the model of the Finnish research center VTT.</p>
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
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
