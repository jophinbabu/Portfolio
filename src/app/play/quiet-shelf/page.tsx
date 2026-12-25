import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/changa";
import "@fontsource-variable/karla";
import QuietShelf from "@/app/demos/quiet-shelf/QuietShelf";
import styles from "@/app/demos/quiet-shelf/shelf.module.css";

const title = "The quiet shelf, a store lit only by its sales";
const description = "A dark store lit only by its sales. When a bug hides an item in the app, nobody complains. The only clue is silence. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/quiet-shelf" },
  openGraph: { title, description, url: "/play/quiet-shelf", siteName: "Jophin Babu", type: "website", images: ["/play/quiet-shelf.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/quiet-shelf.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Made by <Link href="/">Jophin Babu</Link>. The store, the items and the sales are invented.
      </p>
      <header className={styles.head}>
        <h1>The quiet shelf</h1>
        <p>This dark store is lit only by its sales. Each flash is one order. When a bug hides an item in the app, its crate is full but nobody can buy it, and nobody complains. The only clue is silence.</p>
      </header>

      <QuietShelf />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            A lost message or a missing photo gives no error, so a check for each cause will always miss the next one.
            Silence is the same sign for all of them.
          </p>
          <p>
            It has limits. Slow items stay unclear for hours, so their orders are still lost. If the whole store goes quiet because of a fault, this clock stops too, and that needs its own alarm.
            On a usual evening, counting minutes works just as well.
          </p>
          <p>
            Everything here is simulated. It uses statistics and no AI model. I built it with Claude Code. It is my first project in Go, a language that is new to me.
            Next I would feed it a real event stream and compare it with problems that people found by hand.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with Go, WebAssembly, React, TypeScript and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
