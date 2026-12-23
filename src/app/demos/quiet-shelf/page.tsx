import type { Metadata } from "next";
import "@fontsource-variable/changa";
import "@fontsource-variable/karla";
import QuietShelf from "./QuietShelf";
import styles from "./shelf.module.css";

const title = "The quiet shelf, a concept for talabat";
const description = "A dark store lit only by its sales. When a bug hides an item in the app, nobody complains. The only clue is silence. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/quiet-shelf" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/quiet-shelf", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for talabat. This is not an official talabat page. The store, the items and the sales are invented.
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
            Your job ad says the new team will catch problems before they surface. A lost message or a missing photo gives no error, so a check for each cause will always miss the next one.
            Silence is the same sign for all of them.
          </p>
          <p>
            It has limits. Slow items stay unclear for hours, so their orders are still lost. If the whole store goes quiet because of a fault, this clock stops too, and that needs its own alarm.
            On a usual evening, counting minutes works just as well.
          </p>
          <p>
            Everything here is simulated, and I don&apos;t know how your systems do this today. It uses statistics and no AI model. I built it with Claude Code. It is my first project in Go, a language that is new to me.
            Next I would feed it a real event stream and compare it with the problems your teams found.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with Go, WebAssembly, React, TypeScript and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
