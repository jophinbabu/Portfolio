import type { Metadata } from "next";
import "@fontsource-variable/besley/wght.css";
import "@fontsource-variable/spline-sans/wght.css";
import "@fontsource-variable/spline-sans-mono/wght.css";
import Lab from "./Lab";
import styles from "./person.module.css";

const title = "Log in as the wrong person, a concept for PropertySuite";
const description = "A building that is a real Postgres database in your browser. Log in as seven people and see which blinds open. Six small changes each open one that should stay shut. A concept demo by Jophin Babu.";
const JOB = "https://propertysuite.ae/careers/ai-developer";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/wrong-person" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/wrong-person", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for PropertySuite. This is not an official PropertySuite page. Every person, flat and record is invented.</p>
      <Lab />
      <section className={styles.tool} aria-labelledby="tool">
        <div>
          <h2 id="tool">Put it in your pull requests</h2>
          <p>The same idea is <a href="/demos/wrong-person/who-can-see.mjs" download>one file for your own project</a>. It loads your migrations into a Postgres inside Node, logs in as everyone on your list, and writes down who can read, change and delete what.</p>
          <p>You commit that list. When a pull request changes somebody&apos;s view, the check fails and names the person. Nobody has to remember who to test.</p>
        </div>
        <pre tabIndex={0} aria-label="What the check prints"><code>{`$ node who-can-see.mjs
who-can-see: 1 thing changed

  OPENED  Daniel, moved out can read
          rent_payments: 4 rows before, 7 now

If this is what you wanted, run it with
--write and commit access.lock.`}</code></pre>
      </section>
      <section className={styles.honest} aria-label="What is verified and what is assumed">
        <div>
          <h2>Verified</h2>
          <ul>
            <li>The database is real Postgres with real row level security. When the line above the building says so, the answer came from your own tab.</li>
            <li>An automatic test runs all twelve mistakes and six fixes in Postgres. Each mistake is found. After each fix, all seven people see exactly what they should.</li>
            <li>The linter is Supabase&apos;s open source <a href="https://github.com/supabase/splinter" target="_blank" rel="noopener noreferrer">splinter</a>, unchanged. It warns about two of the six.</li>
            <li>The house rules are written twice, once in SQL and once in TypeScript. The checker compares the two.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>I have never seen your database, and I did not test your site. The tables and rules here are my guess at a building like yours.</li>
            <li>The twelve mistakes are my own choice. With other mistakes, the best two people could be different.</li>
            <li>It covers tables and lists. It does not cover file storage, realtime, or server code that uses the service key, which skips every rule.</li>
            <li>This is <a href="https://pglite.dev" target="_blank" rel="noopener noreferrer">PGlite</a>, with Postgres 19. A hosted Supabase project may run an older version. Everything used here exists since version 15.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made for your <a href={JOB} target="_blank" rel="noopener noreferrer">AI Developer</a> role with TypeScript, React, Next.js, Postgres and WebGL, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
