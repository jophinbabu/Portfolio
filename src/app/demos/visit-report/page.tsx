import type { Metadata } from "next";
import "@fontsource-variable/atkinson-hyperlegible-next";
import VisitReport from "./VisitReport";
import styles from "./visit.module.css";

const title = "Visit report, a concept for Vesta Care";
const description = "A nurse says what happened on a home visit. The report for the insurer writes itself. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/visit-report" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/visit-report", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Vesta Care. This is not an official Vesta Care page. The patient is invented. Not for medical use.
      </p>
      <header className={styles.head}>
        <h1>Visit report</h1>
        <p>The nurse says what happened. The progress report for the insurer is ready before she leaves the building.</p>
      </header>

      <VisitReport />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Your website says you share progress reports with insurers and justify an extension when care must continue.
            I guessed that this takes time: collecting notes from every visit, finding the gaps, and counting how many approved visits are left.
          </p>
          <p>
            The app never fills in a number it did not hear. It marks the gap, shows who can complete it, and says in the report when a value was added later.
            The doctor sets the limits and approves the report.
          </p>
          <p>
            This version reads the note with fixed rules, and nothing you type leaves your browser. The Speak button uses your browser&apos;s own speech service.
            Next I would add an AI model for longer notes and Arabic, tested on real wording from your nurses, and a link to your hospital system.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with React, TypeScript and Claude Code by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
