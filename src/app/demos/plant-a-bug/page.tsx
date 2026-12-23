import type { Metadata } from "next";
import "@fontsource-variable/gabarito";
import PlantABug from "./PlantABug";
import styles from "./bug.module.css";

const title = "Plant a bug, a concept for ValueLabs";
const description = "Put a bug into a small investment app and watch the test robot hunt it. One bug gets away, until the missing test is written. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/plant-a-bug" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/plant-a-bug", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for ValueLabs. This is not an official ValueLabs page, and not a real bank. Clients, funds and prices are invented.
      </p>
      <header className={styles.head}>
        <h1>Plant a bug</h1>
        <p>Pick a bug and put it into this small investment app. A robot tester clicks through the real screen to find it. One of the ten gets away.</p>
      </header>

      <PlantABug />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Your ad asks for one person who builds the feature and writes the automation that checks it. So I built both: the screen, its rules,
            and scripts that find fields by their label and click like a person.
          </p>
          <p>
            Passing tests only prove something if they fail when the app is wrong. Planting one-line bugs shows which mistakes the scripts would miss.
            Here that was an order of exactly AED 1,000, so I wrote the seventh script.
          </p>
          <p>
            The app is React and TypeScript, with money in whole fils. The scripts run in your browser and print as Playwright code.
            Next I would add a Node.js API with its own tests, and run every planted bug in CI before a release.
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
