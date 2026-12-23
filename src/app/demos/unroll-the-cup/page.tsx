import type { Metadata } from "next";
import "@fontsource/lalezar";
import "@fontsource/aref-ruqaa/700.css";
import "@fontsource-variable/readex-pro";
import UnrollTheCup from "./UnrollTheCup";
import styles from "./cup.module.css";

const title = "Unroll the cup, a concept for Ashiq Salama Packaging";
const description = "Type a café name, see it on a printed paper cup, then unroll the cup into the flat sheet a printer needs. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/unroll-the-cup" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/unroll-the-cup", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Ashiq Salama Packaging. This is not an official Ashiq Salama Packaging page. Cafés and prices are invented.
      </p>
      <header className={styles.head}>
        <h1>Unroll the cup</h1>
        <p>Type a café name and see it on a printed cup. Then unroll the cup to get the flat sheet your printer needs.</p>
      </header>

      <UnrollTheCup />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            A café owner wants to see the cup and the price before calling. Your designer needs a file that fits the cup.
            This page gives both from the same few choices.
          </p>
          <p>
            A paper cup is part of a cone, so its flat sheet is curved. The page works out that curve for each size, bends the design to fit,
            and packs the pieces on the press sheet. A logo you add stays in your browser.
          </p>
          <p>
            Cup sizes here are common ones, not your moulds, and every price is a sample. Nothing on this page uses AI.
            Next I would add your real sizes and rates, save each order with a Node.js API, and send it to your team on WhatsApp.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with React, TypeScript, WebGL and Claude Code by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
