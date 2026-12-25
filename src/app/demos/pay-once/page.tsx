import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import "@fontsource/bowlby-one/400.css";
import "@fontsource-variable/hanken-grotesk/wght.css";
import Demo from "./Demo";
import styles from "./pay.module.css";

const title = "Try to make it pay twice, a concept for noon";
const description = "Two versions of a weekly seller payout job run as real Python and SQL in your browser. Give them trouble and watch which one pays the wrong amount. A concept demo by Jophin Babu.";
const JOB = "https://www.linkedin.com/jobs/view/4495807800/";
const POLICY = "https://helpcenter.noon.partners/en/category/finance-and-payments/payments-processing-policy";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/pay-once" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/pay-once", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

const read = (name: string) => readFileSync(join(process.cwd(), "src/app/demos/pay-once/py", name), "utf8");
const RUNS = ["money.py", "quick.py", "careful.py", "world.py", "page.py"];

/** Copies a part of the real file, so the page can never show old code. */
function part(source: string, from: string, to: string) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`pay-once: ${from} is not in the file any more`);
  const lines = source.slice(start, end + to.length).split("\n");
  const space = Math.min(...lines.slice(1).filter((l) => l.trim()).map((l) => l.search(/\S/)));
  const indent = source.slice(source.lastIndexOf("\n", start) + 1, start).length;
  return lines.map((l, i) => (i ? l.slice(Math.min(space, indent)) : l)).join("\n");
}

export default function Page() {
  const files = Object.fromEntries(RUNS.map((name) => [name, read(name)]));
  const careful = files["careful.py"], tests = read("test_jobs.py");
  const week = files["world.py"].split('FILE = """\\\n')[1].split('"""')[0];
  const moves = [
    { name: "Write it down before paying", text: "All payouts are saved in one step, and only then does money move. If the machine stops before that step ends, nothing was saved and nothing was sent.",
      code: part(careful, "with db:                     #", "make_payouts(db, week)") },
    { name: "Give every transfer a name", text: "The worst moment for a power cut is after the bank pays and before the job notes it. Then the job sends the same name again, and the bank answers that it was paid. This needs a bank or payment partner that accepts such a name.",
      code: part(careful, "for name, seller, amount in waiting:", "WHERE name = ?\", (name,))") },
    { name: "Save each order once", text: "An order number and a kind can exist only once. A row that comes again changes nothing, this week or next year.",
      code: part(careful, "CREATE TABLE line (", "PRIMARY KEY (order_nr, kind));") },
    { name: "Do not guess", text: "A row with a missing price goes on hold with the reason, and a person looks at it. Everybody else is still paid on time.",
      code: part(careful, "try:\n            line = read_line", "(order, kind, seller, str(reason)))") },
  ];
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for noon. This is not an official noon page. Every shop, order and amount is invented.</p>
      <Demo files={files} week={week} />
      <section className={styles.code} aria-labelledby="code">
        <header>
          <h2 id="code">What the careful version does differently</h2>
          <p>These parts are copied from the file that runs on this page.</p>
        </header>
        <div className={styles.moves}>
          {moves.map(({ name, text, code }) => (
            <article key={name}>
              <h3>{name}</h3>
              <p>{text}</p>
              <pre tabIndex={0} aria-label={`Code: ${name}`}><code>{code}</code></pre>
            </article>
          ))}
        </div>
        <div className={styles.files}>
          {([["quick.py", files["quick.py"]], ["careful.py", careful], ["test_jobs.py", tests]] as const).map(([name, text]) => (
            <details key={name}>
              <summary>{`Read all of ${name}`}<small>{`${text.trim().split("\n").length} lines`}</small></summary>
              <pre tabIndex={0} aria-label={name}><code>{text}</code></pre>
            </details>
          ))}
        </div>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>All 64 mixes of the six troubles end with the right amounts in the careful version. The quick version is right in two of them.</li>
            <li>I put ten bugs into the careful version on purpose, one at a time. The tests found all ten.</li>
            <li>noon&apos;s <a href={POLICY} target="_blank" rel="noopener noreferrer">public seller page</a> says that a statement is made every Wednesday, and that it mixes delivered orders, returns that were paid earlier, and fees. That is why I chose this problem.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>I do not know how noon&apos;s own payout job works, and I do not say that it has these problems. The quick version is my own first draft.</li>
            <li>The fee rates and the return rule are examples. Your real rules have many more kinds of lines.</li>
            <li>The database here is SQLite, because it runs inside a browser. BigQuery <a href="https://docs.cloud.google.com/bigquery/docs/primary-foreign-keys" target="_blank" rel="noopener noreferrer">does not enforce unique keys</a>, so there the job must check for itself, for example with MERGE. I know that from the documentation. I have not used BigQuery at work.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Made for your <a href={JOB} target="_blank" rel="noopener noreferrer">Software Development Engineer 1, Backend</a> role with Python, SQL, TypeScript and three.js, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
