import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource/b612/400.css";
import "@fontsource/b612/700.css";
import Floor from "@/app/demos/lift-the-floor/Floor";
import Trial from "@/app/demos/lift-the-floor/Trial";
import { NIGHTS, emptyReport, runNights } from "@/app/demos/lift-the-floor/lib/trial.ts";
import styles from "@/app/demos/lift-the-floor/lift.module.css";

const title = "Lift the floor, find the one broken box";
const description = "An airport IT desk at 3 am. The calls sound like different problems, and one box under the floor is broken. Find it from the calls alone. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/lift-the-floor" },
  openGraph: { title, description, url: "/play/lift-the-floor", siteName: "Jophin Babu", type: "website", images: ["/play/lift-the-floor.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/lift-the-floor.jpg"] },
};

export default function Page() {
  // The same 1,000 nights for everyone, until the visitor plays new ones.
  const first = { ask: runNights(emptyReport(), 1, NIGHTS, true, 0), listen: runNights(emptyReport(), 1, NIGHTS, false, 0) };
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The airport, the calls and the faults are invented.</p>
      <Floor />
      <Trial first={first} />
      <section className={styles.how} aria-labelledby="how">
        <h2 id="how">How it decides</h2>
        <div>
          <p>There is a map of what each thing on the floor needs: 74 devices and the 12 boxes they hang on. Every box is one possible story. A call makes some stories more likely and others less likely.</p>
          <p>Silence counts too. If the print server were down, more printers would call. After a few quiet minutes, that story gets weaker.</p>
          <p>Then it looks at every question the caller could answer from where they stand, and picks the one that removes the most doubt.</p>
          <p>It is plain probability, not an AI model. So it gives the same answer every time, and you can always see why.</p>
        </div>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>Automatic tests play thousands of nights, with and without mistakes in the map.</li>
            <li>The messages use only what the calls and answers say. Another test checks that.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>The map is my own guess at a small airport. It is not a real one.</li>
            <li>The 1,000 nights come from the same rules that the search uses. Real calls are messier, so real numbers would be lower.</li>
            <li>In a real desk, the map would come from the service tool. In ServiceNow it is called the CMDB. I know that from its documentation. I have not used ServiceNow at work.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React and three.js by Jophin Babu, together with Claude Code. I did on-site IT support in a hospital: Windows, printers, network, user accounts.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
