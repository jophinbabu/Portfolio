import type { Metadata } from "next";
import "@fontsource/rozha-one/400.css";
import "@fontsource-variable/jost";
import "@fontsource-variable/red-hat-mono";
import Own from "./Own";
import Silence from "./Silence";
import Waiting from "./Waiting";
import styles from "./waiting.module.css";

const title = "Still waiting, a concept for Canadian Specialist Hospital";
const description = "The lab has finished, but the doctor sees nothing. Follow a result through a hospital, find where it got stuck, repair it, and check your own HL7 messages. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/still-waiting" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/still-waiting", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Canadian Specialist Hospital. This is not an official hospital page. All patients, staff and results are invented.
      </p>
      <Waiting />
      <Own />
      <Silence />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">What is behind it</h2>
        <div>
          <p>
            Your job post asks for someone who keeps the hospital system connected with EMR, PACS and LIS, helps doctors, and works with vendors. This page is that job in small.
            The College of American Pathologists names the same causes: <a href="https://documents.cap.org/documents/laboratory-interoperability-best-practices.pdf" target="_blank" rel="noopener noreferrer">patient numbers that do not match, tests mapped to the wrong place, and error logs that nobody watches</a>.
          </p>
          <p>
            In a <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5513146" target="_blank" rel="noopener noreferrer">study of 45 institutions</a>, 99.3 percent of results reached the doctor&apos;s system with the right value, but only 69.6 percent arrived with everything a report should have.
          </p>
          <p>
            The rules for Dubai come from the public <a href="https://nabidh.dha.gov.ae/cms/uploads/2e7d1d314895443b98019bd4c6e0acfc.pdf" target="_blank" rel="noopener noreferrer">NABIDH integration guide</a> of July 2020. Newer versions exist for connected hospitals, so please compare with yours.
          </p>
        </div>
        <div>
          <h3>What it does not do</h3>
          <p>
            It uses fixed rules and no AI, so the same message always gives the same answer. It is not connected to any hospital, and I do not know which systems you use. It checks the most common mistakes, not every rule of HL7. A repair is only offered when name and date of birth both fit one patient. In real life, a person should still confirm it.
          </p>
          <p>It hides patient details in the usual fields and in free text, but nobody should share a real message without reading it first. I built the page with Claude Code.</p>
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
