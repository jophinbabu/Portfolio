import type { Metadata } from "next";
import "@fontsource-variable/archivo/wdth.css";
import SandRescue from "./SandRescue";
import styles from "./rescue.module.css";

const title = "Sand rescue, a concept for Dubai 4x4";
const description = "A stuck driver asks for help and the control room sends a crew. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/sand-rescue" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/sand-rescue", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Dubai 4x4. This is not an official Dubai 4x4 page. Do not use it in a real emergency.
      </p>
      <header className={styles.head}>
        <h1>Sand rescue</h1>
        <p>A driver gets stuck. The control room sees where, and sends the crew with the right equipment.</p>
      </header>

      <SandRescue />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Your job ad asks for iPhone, Android and Windows apps, and mentions GPS tracking and booking.
            I guessed what that could mean in the desert: a phone app for the driver, and a desktop screen for the person who sends help.
          </p>
          <p>
            Signal is weak between the dunes. So a request made with no signal is kept on the phone and sent when signal returns,
            and the driver can also send it as a text message with the exact position.
          </p>
          <p>
            The map drawing, crews and drivers are invented, and a minute passes every second.
            In a real version I would add live crew GPS, push messages, payment and Arabic. Nothing you enter leaves your browser.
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
