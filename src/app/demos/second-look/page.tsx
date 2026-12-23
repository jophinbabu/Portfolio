import type { Metadata } from "next";
import "@fontsource-variable/shantell-sans/wght.css";
import SecondLook from "./SecondLook";
import styles from "./look.module.css";

const title = "Second look, a concept for OVI";
const description = "See who your screening rules leave out, and let them answer before you say no. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/second-look" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/second-look", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for OVI. This is not an official OVI page. All applicants are invented.
      </p>
      <header className={styles.head}>
        <h1>Second look</h1>
        <p>See who your screening rules leave out, and let them answer before you say no.</p>
      </header>

      <SecondLook />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Milo already scores CVs against rules, weights and red flags. I am a job applicant myself, so I looked at it from the other side.
            Good people are lost to small things: &ldquo;Expo&rdquo; in place of &ldquo;React Native&rdquo;, or one month short of three years.
          </p>
          <p>
            Three ideas for OVI. Name the people a single rule keeps out, while the recruiter is still writing the rules.
            Mark the exact words in the CV behind each point. Give the applicant one chance to answer, and let a person decide.
          </p>
          <p>
            The scores here are worked out from the CV text with fixed rules, and nothing you paste leaves your browser.
            In OVI, Milo would do the reading. I would test first how often a second look changes the decision.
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
