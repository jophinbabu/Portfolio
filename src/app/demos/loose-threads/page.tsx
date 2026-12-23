import type { Metadata } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/albert-sans";
import LooseThreads from "./LooseThreads";
import Title from "./Title";
import styles from "./threads.module.css";

const title = "Loose threads, a concept for Bain & Company";
const description = "A seller makes six claims about a company. Pull a thread and see which numbers hold each claim up, and which claims come apart. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/loose-threads" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/loose-threads", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Bain &amp; Company. This is not an official Bain page. The laundry company, its hotels and all numbers are invented.
      </p>
      <header className={styles.head}>
        <Title />
        <p>A company that washes sheets for hotels is for sale, and the seller makes six claims. Pull a thread to see the numbers behind each one.</p>
      </header>

      <LooseThreads />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Your ad asks for AI features with human review. A model can read a pitch and suggest what to check.
            This page is the part I would not leave to a model: the sums, the links to the source, and the sign-off.
          </p>
          <p>
            Nobody typed the links by hand. The code notes every cell as it reads it, and a test changes the other cells over 2,000 times to prove none is missing.
            An approval belongs to the evidence, so it stops counting when a number behind it changes.
          </p>
          <p>
            It runs in your browser with React and TypeScript, and there is no AI in it. Next I would move the checks to FastAPI, keep the log in PostgreSQL,
            and let a model propose the steps that a person then pulls on.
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
