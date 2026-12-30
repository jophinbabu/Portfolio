import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/national-park/wght.css";
import Lab from "@/app/demos/until-somebody-says-no/Lab";
import styles from "@/app/demos/until-somebody-says-no/town.module.css";

const title = "It works until somebody says no, a process map as a real town";
const description = "A process map as a real map: send a request through, see where it gets stuck, close the gap and take the Google Apps Script with you. A demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/until-somebody-says-no" },
  openGraph: { title, description, url: "/play/until-somebody-says-no", siteName: "Jophin Babu", type: "website", images: ["/play/until-somebody-says-no.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/until-somebody-says-no.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The processes are invented.</p>
      <Lab open />
      <section className={styles.why} aria-labelledby="whyTitle">
        <h2 id="whyTitle">Why I made this</h2>
        <div>
          <p>A process map usually shows the day when everything goes well. The software also has to know what to do on all the other days.</p>
          <p>The other days are not rare. In a study of travel claims at a Dutch university, <a href="https://www.researchgate.net/publication/348663517_Business_Process_Intelligence_Challenge_2020_Analysis_and_evaluation_of_a_travel_process" target="_blank" rel="noopener noreferrer">about 22% of the international ones</a> had to be sent in again. And in a study of 2,003 process models from companies, <a href="https://www.vdaalst.com/publications/p422.pdf" target="_blank" rel="noopener noreferrer">about 11%</a> had a formal error.</p>
        </div>
        <div>
          <h3>When you do not need the script</h3>
          <p>If somebody only has to approve a file, use the approvals in Google Drive. If the process belongs in an HR or finance system, build it there. A script in a sheet is good for the small processes in between, and it should run from a shared account: <a href="https://developers.google.com/apps-script/guides/triggers/installable" target="_blank" rel="noopener noreferrer">triggers always run as the person who made them</a>.</p>
        </div>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is not">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>1,000 random processes. After the fixes, no request gets stuck in any of them.</li>
            <li>The finished script plays the same requests as the town, more than 500 of them, and ends each one the same way. Google&apos;s services were replaced by stand-ins that complain when something is saved without a lock.</li>
            <li>The access request example ran once in a real Google account, on 27 December 2026: the no, the correction, the deputy and the last email all worked. That run also showed me two mistakes, and both are fixed.</li>
            <li>The rules are fixed. The same process always gives the same answer, and no AI model is asked.</li>
          </ul>
        </div>
        <div>
          <h2>Not checked</h2>
          <ul>
            <li>In that Google run, one person played every role, and I started the daily check by hand. Please try it with a copy and with your own addresses first.</li>
            <li>These are not the processes of a real company.</li>
            <li>Steps run one after the other here. Two steps at the same time, or a different way for a large amount, are not in it.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, three.js and Google Apps Script by Jophin Babu, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
