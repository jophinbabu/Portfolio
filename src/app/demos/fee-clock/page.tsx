import type { Metadata } from "next";
import "@fontsource-variable/overpass";
import FeeClock from "./FeeClock";
import styles from "./clock.module.css";

const title = "Fee clock, a concept for Gateworth Group";
const description = "A placement fee is not really yours until the client pays and the guarantee ends. See what is safe to count on any day. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/fee-clock" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/fee-clock", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Gateworth Group. This is not an official Gateworth page. All companies, fees and terms are invented.
      </p>
      <header className={styles.head}>
        <h1>Fee clock</h1>
        <p>A placement fee is not really yours until the client pays and the guarantee ends. See what is safe to count on any day.</p>
      </header>

      <FeeClock />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Many recruitment terms refund less of the fee the longer the candidate stays, and only if the client paid the invoice on time.
            So the same payment can be safe for one placement and still at risk for another. A spreadsheet hides that.
          </p>
          <p>
            It is built like payment software. Money is kept in whole fils, every event is a balanced entry in the books, and a repeated bank line is never counted twice.
            A test runs 2,000 random placements and checks that the books and the chart always agree.
          </p>
          <p>
            The matching uses fixed rules, and nothing you paste leaves your browser. Next I would let an AI model read payment emails and PDFs,
            keep these rules as the check before anything is recorded, and add UAE e-invoicing, due by 1 July 2027 for firms with revenue under AED 50 million.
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
