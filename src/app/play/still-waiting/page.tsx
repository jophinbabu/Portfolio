import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource/rozha-one/400.css";
import "@fontsource-variable/jost";
import "@fontsource-variable/red-hat-mono";
import Own from "@/app/demos/still-waiting/Own";
import Silence from "@/app/demos/still-waiting/Silence";
import Waiting from "@/app/demos/still-waiting/Waiting";
import styles from "@/app/demos/still-waiting/waiting.module.css";

const title = "Still waiting, find the stuck lab result";
const description = "The lab has finished, but the doctor sees nothing. Follow a result through a hospital, find where it got stuck and repair it. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/still-waiting" },
  openGraph: { title, description, url: "/play/still-waiting", siteName: "Jophin Babu", type: "website", images: ["/play/still-waiting.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/still-waiting.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. All patients, staff and results are invented.</p>
      <Waiting />
      <Own />
      <Silence />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">What is behind it</h2>
        <div>
          <p>
            A hospital has one system for patients, one for the lab, one for X-rays and one for the doctor. They send each other messages, and when one gets stuck, a doctor waits.
            The College of American Pathologists names the same causes as this page: <a href="https://documents.cap.org/documents/laboratory-interoperability-best-practices.pdf" target="_blank" rel="noopener noreferrer">patient numbers that do not match, tests mapped to the wrong place, and error logs that nobody watches</a>.
          </p>
          <p>
            In a <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5513146" target="_blank" rel="noopener noreferrer">study of 45 institutions</a>, 99.3 percent of results reached the doctor&apos;s system with the right value, but only 69.6 percent arrived with everything a report should have.
          </p>
          <p>
            The rules for Dubai come from the public <a href="https://nabidh.dha.gov.ae/cms/uploads/2e7d1d314895443b98019bd4c6e0acfc.pdf" target="_blank" rel="noopener noreferrer">NABIDH integration guide</a> of July 2020. Newer versions exist for connected hospitals, so compare them before you use it.
          </p>
        </div>
        <div>
          <h3>What it does not do</h3>
          <p>
            It uses fixed rules and no AI, so the same message always gives the same answer. It is not connected to any hospital, and real hospitals use many different systems. It checks the most common mistakes, not every rule of HL7. A repair is only offered when name and date of birth both fit one patient. In real life, a person should still confirm it.
          </p>
          <p>It hides patient details in the usual fields and in free text, but nobody should share a real message without reading it first. I built the page with Claude Code.</p>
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
