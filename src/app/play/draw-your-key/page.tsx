import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource-variable/geist-mono";
import Bench from "@/app/demos/draw-your-key/Bench";
import styles from "@/app/demos/draw-your-key/key.module.css";

const title = "Draw your own key, from a line to twelve words";
const description = "Draw a line and it becomes a steel key with twelve real recovery words. See how much chance a drawing holds, and why a wrong word can still open a wallet. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/draw-your-key" },
  openGraph: { title, description, url: "/play/draw-your-key", siteName: "Jophin Babu", type: "website", images: ["/play/draw-your-key.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/draw-your-key.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. This is not a wallet. Test networks only.</p>
      <Bench open />

      <section className={styles.about} aria-labelledby="about">
        <div>
          <h2 id="about">How I checked it</h2>
          <p>I made 300 random phrases and compared the first test address of this page with the <a href="https://www.npmjs.com/package/@mintlayer/wasm-lib" target="_blank" rel="noopener noreferrer">official library of that network</a>, Mintlayer. All 300 were the same. The words are checked against the <a href="https://github.com/trezor/python-mnemonic/blob/master/vectors.json" target="_blank" rel="noopener noreferrer">official BIP39 examples</a>.</p>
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
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
