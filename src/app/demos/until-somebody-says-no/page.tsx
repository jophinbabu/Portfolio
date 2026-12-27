import type { Metadata } from "next";
import "@fontsource-variable/national-park/wght.css";
import Lab from "./Lab";
import styles from "./town.module.css";

const title = "It works until somebody says no, a concept for Snoonu";
const description = "A process map as a real map: send a request through, see where it gets stuck, close the gap and take the Google Apps Script with you. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/until-somebody-says-no" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/until-somebody-says-no", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for Snoonu. This is not an official Snoonu page. The processes are invented.</p>
      <Lab />
      <section className={styles.why} aria-labelledby="whyTitle">
        <h2 id="whyTitle">Why I made this</h2>
        <div>
          <p>Your <a href="https://snoonu.keka.com/careers/jobdetails/6013" target="_blank" rel="noopener noreferrer">job post</a> says that the developer turns complex process maps into software. A map usually shows the day when everything goes well. The software also has to know what to do on all the other days.</p>
          <p>The other days are not rare. In a study of travel claims at a Dutch university, <a href="https://www.researchgate.net/publication/348663517_Business_Process_Intelligence_Challenge_2020_Analysis_and_evaluation_of_a_travel_process" target="_blank" rel="noopener noreferrer">about 22% of the international ones</a> had to be sent in again. And in a study of 2,003 process models from companies, <a href="https://www.vdaalst.com/publications/p422.pdf" target="_blank" rel="noopener noreferrer">about 11%</a> had a formal error.</p>
        </div>
        <div>
          <h3>When you do not need the script</h3>
          <p>If somebody only has to approve a file, use the approvals in Google Drive. If the process belongs in your HR or finance system, build it there. A script in a sheet is good for the small processes in between, and it should run from a shared account: <a href="https://developers.google.com/apps-script/guides/triggers/installable" target="_blank" rel="noopener noreferrer">triggers always run as the person who made them</a>.</p>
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
            <li>I do not know your processes, and I do not say that they have these gaps. The rider example is invented. Its topics come from your public job posts.</li>
            <li>Steps run one after the other here. Two steps at the same time, or a different way for a large amount, are not in it.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made with TypeScript, React, three.js and Google Apps Script, together with Claude Code.</span>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in/#contact">Write to me</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
