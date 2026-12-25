import type { Metadata } from "next";
import Link from "next/link";
import BloodLink from "./BloodLink";
import styles from "./blood.module.css";

const title = "Follow one bag of blood, a playable BloodLink";
const description = "Choose a donor, spin the blood into three parts, then try to give it to the wrong patient. The app stops you. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/bloodlink" },
  openGraph: { title, description, url: "/play/bloodlink", siteName: "Jophin Babu", type: "website", images: ["/play/bloodlink.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/bloodlink.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Made by <Link href="/">Jophin Babu</Link>. Every donor, patient and record is invented. Not for medical use.
      </p>
      <header className={styles.head}>
        <h1>Follow one bag of blood</h1>
        <p>Take it from a donor to three patients. On the way, try to make a mistake. The app should stop you.</p>
      </header>

      <BloodLink />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div>
          <p>
            I worked on BloodLink at Jescon Technologies. It is the blood bank system of Amala Hospital, and more than 50 people there use it every day.
            It needs a hospital login, so I made this small version to show what it does.
          </p>
          <p><Link href="/#bloodlink">See screenshots of the real app</Link></p>
        </div>
        <div>
          <p>
            This is new code with invented data. It has no code, records or logos from the hospital. The donor checks follow India&apos;s rules, and the matching follows the ABO and Rh table, but both are simplified.
            A real blood bank also tests the actual blood of the donor and the patient together before a transfusion.
          </p>
          <p>The rules are separate from the page and have their own tests. I built it with Claude Code.</p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js and Canvas by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
