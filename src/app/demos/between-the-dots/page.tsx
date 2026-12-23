import type { Metadata } from "next";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-semi-condensed/700.css";
import BetweenTheDots from "./BetweenTheDots";
import styles from "./dots.module.css";

const title = "Between the dots, a concept for Geotab";
const description = "A tracker sends a few dots, not every second of a drive. See in 3D what those dots can prove about a driver, and what they can't. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/between-the-dots" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/between-the-dots", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Geotab. This is not an official Geotab page. The town, the vans and the drives are invented.
      </p>
      <header className={styles.head}>
        <h1>Between the dots</h1>
        <p>A vehicle tracker sends a few dots, not every second of a drive. Before anyone blames a driver, see what those dots can prove and what they can&apos;t.</p>
      </header>

      <BetweenTheDots />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Geotab has written openly about curve logging: the device keeps only the points it needs to stay within an allowed error.
            I liked that idea and asked one more question. If the error is known, what can a rule like &ldquo;speeding in a school zone&rdquo; prove?
          </p>
          <p>
            Here the rule is a block in the air and the drive is a tube as thick as the error. If the tube is inside the block, speeding is proven. If they never touch, the driver is cleared.
            If they only touch, the page asks for more dots, but just for those seconds. The same seconds are the video worth fetching from a dashcam.
          </p>
          <p>
            This is my own small version of the public Ramer-Douglas-Peucker method, not Geotab&apos;s code, and I don&apos;t know how your rules handle this today.
            It leaves out GPS error, which adds a few metres, and it assumes the device still holds the full record for a short time. Nothing here uses AI.
            Next I would run it on real log records from the MyGeotab API and move the check to a Python service.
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
