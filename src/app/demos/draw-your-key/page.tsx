import type { Metadata } from "next";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource-variable/geist-mono";
import Bench from "./Bench";
import styles from "./key.module.css";

const title = "Draw your own key, a concept for Mintlayer";
const description = "Draw a line and it becomes a steel key with twelve real recovery words. See how much chance a drawing really holds, why a wrong word can still open a wallet, and how to find it. A concept demo by Jophin Babu.";
const REPO = "https://github.com/mintlayer/mojito-me-neo";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/draw-your-key" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/draw-your-key", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Mintlayer. This is not an official Mintlayer page and not a wallet. Test networks only.</p>
      <Bench />

      <section className={styles.app} aria-labelledby="app">
        <h2 id="app">What this could add to the new app</h2>
        <p className={styles.lead}>I read the code of <a href={REPO} target="_blank" rel="noopener noreferrer">mojito-me-neo</a>, the main branch and the open pull requests up to number 8, on 24 December 2026. Three screens could use what you just tried.</p>
        <dl>
          <div>
            <dt>Draw your own entropy</dt>
            <dd><p><b>Now</b> Every point counts as 2 bits, so a line along a ruler fills the bar. The comment in the code already says that a real version should measure it.</p><p><b>With this</b> Four guessers set the price while you draw, and the screen can say why a line is worth little.</p></dd>
          </div>
          <div>
            <dt>Import recovery phrase</dt>
            <dd><p><b>Now</b> If the check fails, the screen says that a word is probably wrong, and stops there.</p><p><b>With this</b> If the owner remembers one address, the phone can name the wrong word in seconds, without sending anything.</p></dd>
          </div>
          <div>
            <dt>Account discovery</dt>
            <dd><p><b>Now</b> If the wallet has no history, the app says so and restores it anyway.</p><p><b>With this</b> It can add the likely reason: 1 in 16 wrong phrases of 12 words passes the check, and 1 in 256 of 24 words.</p></dd>
          </div>
        </dl>
        <p className={styles.lead}>The README asks for an issue before any larger change, so I would start there. If you like one of these, I would be glad to build it with you in React Native.</p>
      </section>

      <section className={styles.about} aria-labelledby="about">
        <div>
          <h2 id="about">How I checked it</h2>
          <p>I made 300 random phrases and compared the test addresses of this page with those of <a href="https://www.npmjs.com/package/@mintlayer/wasm-lib" target="_blank" rel="noopener noreferrer">Mintlayer&apos;s own library</a>. All 300 were the same. The words are checked against the <a href="https://github.com/trezor/python-mnemonic/blob/master/vectors.json" target="_blank" rel="noopener noreferrer">official BIP39 examples</a>.</p>
          <p>The guessers are a small version of the predictors in <a href="https://csrc.nist.gov/pubs/sp/800/90/b/final" target="_blank" rel="noopener noreferrer">NIST SP 800-90B</a>, the standard for testing random sources.</p>
        </div>
        <div>
          <h2>What it does not do</h2>
          <p>The number of bits is an estimate, not a proof. A cleverer guesser may find more patterns, and that is why the line is only stirred into the numbers of the device.</p>
          <p>It is not a wallet and has not been audited. It has no connection to any network and never asks for a phrase. Nothing you draw leaves this browser. It uses fixed rules and no AI. I built the page with Claude Code.</p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
