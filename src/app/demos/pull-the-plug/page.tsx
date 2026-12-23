import type { Metadata } from "next";
import "@fontsource-variable/familjen-grotesk";
import PullThePlug from "./PullThePlug";
import styles from "./plug.module.css";

const title = "Pull the plug, a concept for Edrak";
const description = "Cut the power on an AI agent halfway through a purchase. It picks up where it stopped and never orders twice. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/pull-the-plug" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/pull-the-plug", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Edrak. This is not an official Edrak page. The purchase and all companies in it are invented.
      </p>

      <PullThePlug />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">How it works</h2>
        <div className={styles.aboutText}>
          <p>
            The hard part of a long task is the second between doing something and writing down that it is done. If the power goes there, the agent
            has to find out what really happened before it acts again.
          </p>
          <p>
            Each kind of action needs its own answer. Reading can simply be repeated. The ERP gets a key, so the same order sent twice stays one order.
            Email has no key, so the agent looks in Sent first. And an approval covers one supplier at one price, so a new price means asking again.
          </p>
          <p>
            The agent, ERP and mail are small simulations in your browser with fixed rules, not an AI model. My tests cut the power at every pair of moments
            and in 5,000 random runs. Next I would add a real queue and database, many tasks at once, and a reminder when nobody decides.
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
