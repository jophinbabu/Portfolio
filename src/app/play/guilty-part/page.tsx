import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/onest";
import GuiltyPart from "@/app/demos/guilty-part/GuiltyPart";
import Proof from "@/app/demos/guilty-part/Proof";
import styles from "@/app/demos/guilty-part/part.module.css";

const title = "The guilty part, a crane that finds its own fault";
const description = "A crane acts out its fault and comes apart in the air. Each answer sends the innocent parts home, until one is left. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/guilty-part" },
  openGraph: { title, description, url: "/play/guilty-part", siteName: "Jophin Babu", type: "website", images: ["/play/guilty-part.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/guilty-part.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Made by <Link href="/">Jophin Babu</Link>. The crane, the faults and the stock are invented.
      </p>
      <GuiltyPart />
      <Proof />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div>
          <p>
            A crane that stops far from the workshop costs money every hour, and the mechanic beside it may not speak the language of the office. So in this demo
            a mechanic describes the fault in his own language, and the office gets the job card in English.
          </p>
          <p>
            The page calls no AI model. It reads the sentence with a word list and picks each question with probability, so it works without a connection once it has loaded.
            In a real product, a language model could read free sentences, and this engine would still choose the part, because its steps can be checked.
          </p>
          <p>
            The fault numbers are my own simple guesses, so please don&apos;t use this on a real crane. The next step would be to replace them with real repair records.
            The Hindi, Arabic and Chinese were written with AI, so a native speaker should check them first. I built the page with Claude Code. The microphone uses your browser&apos;s own speech service.
          </p>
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
