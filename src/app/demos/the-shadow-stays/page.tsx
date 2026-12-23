import type { Metadata } from "next";
import "@fontsource-variable/sofia-sans";
import "@fontsource-variable/sofia-sans-extra-condensed";
import { tally } from "./lib/gateway";
import { build } from "./lib/town";
import { Api, Everyone } from "./Proof";
import Shadow from "./Shadow";
import styles from "./shadow.module.css";

const title = "The shadow stays, a concept for Saal.ai";
const description = "An AI gateway takes the name out of a hospital record. 10,000 people on the sand show why one patient can still be found, and how to hide her again. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/the-shadow-stays" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/the-shadow-stays", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

/** Counted once when the site is built, by the same code that runs in the browser. */
const town = build(), first = { names: tally(town, "names", 20), each: tally(town, "each", 20), budget: tally(town, "budget", 20) };

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Saal.ai. This is not an official Saal.ai page. The hospital, the town and all patients are invented.
      </p>
      <Shadow />
      <Everyone first={first} />
      <Api />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">Why I made this for Saal.ai</h2>
        <div>
          <p>
            Your AgendiX page says that personal data is found and removed before a request leaves the company, and that the money for each call is reserved before it is made.
            This demo puts the two ideas together: a privacy budget for each person, reserved before each call.
          </p>
          <p>
            The gap is real. A <a href="https://zenodo.org/records/25263815" target="_blank" rel="noopener noreferrer">paper from 16 December 2026</a> tested a personal data gateway in production. It let through only 12 of 1,120 direct identifiers, such as names.
            The facts that were left still carried 9.4 of the 13.3 bits that are needed to find one person among 10,000. UAE law also counts someone as identifiable when linking data points to them.
          </p>
        </div>
        <div>
          <h3>What it does not do</h3>
          <p>
            The page calls no AI model. It counts people with the same facts, and that needs a list of everybody, as a hospital has. It does not read free text, so finding the facts in a message is a separate job.
            A big enough crowd also does not help when everyone in it shares the same secret.
          </p>
          <p>
            How useful each fact is to each agent is my own guess. Real numbers should come from tests with your agents. I built the page with Claude Code.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js, Node.js and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
