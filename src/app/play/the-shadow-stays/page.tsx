import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/sofia-sans";
import "@fontsource-variable/sofia-sans-extra-condensed";
import { tally } from "@/app/demos/the-shadow-stays/lib/gateway";
import { build } from "@/app/demos/the-shadow-stays/lib/town";
import { Api, Everyone } from "@/app/demos/the-shadow-stays/Proof";
import Shadow from "@/app/demos/the-shadow-stays/Shadow";
import styles from "@/app/demos/the-shadow-stays/shadow.module.css";

const title = "The shadow stays, 10,000 people and one secret";
const description = "An AI gateway takes the name out of a hospital record. 10,000 people on the sand show why one patient can still be found, and how to hide her again. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/the-shadow-stays" },
  openGraph: { title, description, url: "/play/the-shadow-stays", siteName: "Jophin Babu", type: "website", images: ["/play/the-shadow-stays.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/the-shadow-stays.jpg"] },
};

/** Counted once when the site is built, by the same code that runs in the browser. */
const town = build(), first = { names: tally(town, "names", 20), each: tally(town, "each", 20), budget: tally(town, "budget", 20) };

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Made by <Link href="/">Jophin Babu</Link>. The hospital, the town and all patients are invented.
      </p>
      <Shadow />
      <Everyone first={first} />
      <Api path="/play/the-shadow-stays/api" />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">Why I made this</h2>
        <div>
          <p>
            Many companies put a gateway in front of their AI agents. It takes out names and other personal data before a request leaves the company.
            This demo adds a privacy budget for each person, reserved before each call, in the same way that a gateway can reserve money.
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
            How useful each fact is to each agent is my own guess. Real numbers should come from tests with real agents. I built the page with Claude Code.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js, Node.js and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
